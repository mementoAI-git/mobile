import { afterEach, describe, expect, jest, test } from 'bun:test';

import type { OpenAiLiveSessionOptions } from './openai-live-session';
import {
  DEVICE_TOOL_FAILED,
  OPENAI_DEVICE_TOOLS,
  OPENAI_CALL_POLL_INTERVAL_MS,
  OPENAI_CALL_POLL_MAX_MS,
  OPENAI_RECORDING_TOAST,
  OPENAI_VOICE_FAILURE_MESSAGE,
  pollVoiceCallEnded,
  startOpenAiVoiceCall,
  type OpenAiCallLogEvent,
  type OpenAiVoiceCallOptions,
} from './openai-voice-call';
import type { OpenAIVoiceLiveToken } from './voice-live-config';
import type { VoiceProviderCloseReason, VoiceProviderEffect } from './voice-provider-session';

function token(sessionTicket: string, callTicket = 'call-ticket-1'): OpenAIVoiceLiveToken {
  return {
    provider: 'openai',
    sessionTicket,
    model: 'gpt-live',
    voiceName: 'marin',
    supportsVoiceTurns: true,
    serverTools: ['update_profile'],
    callTicket,
  };
}

type FakeSession = {
  options: OpenAiLiveSessionOptions;
  sessionId: string | null;
  connected: boolean;
  closed: boolean;
  muted: boolean[];
  outputs: Array<{ callId: string; output: string }>;
  emit(effect: VoiceProviderEffect): void;
};

function setup(overrides: Partial<OpenAiVoiceCallOptions> = {}) {
  const sessions: FakeSession[] = [];
  const posts: Array<{ url: string; body: unknown }> = [];
  const captions: Array<[string, string]> = [];
  const ended: VoiceProviderCloseReason[] = [];
  const serverTools: Array<{ name: string; callId: string; args: Record<string, unknown> }> = [];
  const refreshes: number[] = [];
  const createSession = (options: OpenAiLiveSessionOptions) => {
    const listeners = new Set<(effect: VoiceProviderEffect) => void>();
    const fake: FakeSession = {
      options,
      sessionId: null,
      connected: false,
      closed: false,
      muted: [],
      outputs: [],
      emit(effect) {
        for (const listener of [...listeners]) listener(effect);
      },
    };
    sessions.push(fake);
    return {
      get sessionId() {
        return fake.sessionId;
      },
      async connect() {
        fake.connected = true;
      },
      setMuted(muted: boolean) {
        fake.muted.push(muted);
      },
      sendToolOutput(callId: string, output: string) {
        fake.outputs.push({ callId, output });
      },
      close() {
        if (fake.closed) return;
        fake.closed = true;
        fake.emit({ type: 'closed', reason: 'close_requested' });
      },
      onEffect(listener: (effect: VoiceProviderEffect) => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  };
  const call = startOpenAiVoiceCall({
    token: token('session-ticket-1'),
    callId: 'call-1',
    post: async (url, body) => {
      posts.push({ url, body });
      return { data: { sdp: 'answer-sdp', session_id: 'sess_1' } };
    },
    refreshToken: async () => {
      refreshes.push(1);
      return token(`session-ticket-${refreshes.length + 1}`);
    },
    deviceTools: {
      look_at_screen: () => 'You are on Stories.',
    },
    applyServerToolEffects: async (name, callId, args) => {
      serverTools.push({ name, callId, args });
    },
    onCaption: (role, delta) => captions.push([role, delta]),
    onEnded: (reason) => ended.push(reason),
    createSession,
    ...overrides,
  });
  return { call, sessions, posts, captions, ended, serverTools, refreshes };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  jest.useRealTimers();
});

describe('startOpenAiVoiceCall', () => {
  test('starts the session by posting the offer with the session ticket', async () => {
    const { sessions, posts } = setup();

    expect(sessions).toHaveLength(1);
    expect(sessions[0].connected).toBe(true);
    const answer = await sessions[0].options.startSession('offer-sdp');

    expect(posts).toEqual([
      {
        url: '/ai/voice/openai/sessions',
        body: { sdp: 'offer-sdp', session_ticket: 'session-ticket-1' },
      },
    ]);
    expect(answer).toEqual({ sdp: 'answer-sdp', sessionId: 'sess_1' });
  });

  test('passes captions on', () => {
    const { sessions, captions } = setup();

    sessions[0].emit({ type: 'user-transcript', delta: 'Hello' });
    sessions[0].emit({ type: 'assistant-transcript', delta: 'Hi there' });

    expect(captions).toEqual([
      ['user', 'Hello'],
      ['ai', 'Hi there'],
    ]);
  });

  test('runs device tools and sends their output', async () => {
    const { sessions, serverTools } = setup();

    sessions[0].emit({ type: 'tool-call', id: 'fc_1', name: 'look_at_screen', args: {} });
    await flush();

    expect(sessions[0].outputs).toEqual([{ callId: 'fc_1', output: 'You are on Stories.' }]);
    expect(serverTools).toEqual([]);
  });

  test('a device tool that throws still answers the model', async () => {
    const { sessions } = setup({
      deviceTools: {
        press_button: () => {
          throw new Error('gone');
        },
      },
    });

    sessions[0].emit({ type: 'tool-call', id: 'fc_2', name: 'press_button', args: {} });
    await flush();

    expect(sessions[0].outputs).toHaveLength(1);
    expect(sessions[0].outputs[0].callId).toBe('fc_2');
  });

  test('a device tool with no handler sends an error output, not a server call', async () => {
    const { sessions, serverTools } = setup({ deviceTools: {} });

    sessions[0].emit({ type: 'tool-call', id: 'fc_4', name: 'scroll', args: { direction: 'down' } });
    await flush();

    expect(sessions[0].outputs).toEqual([{ callId: 'fc_4', output: DEVICE_TOOL_FAILED }]);
    expect(serverTools).toEqual([]);
  });

  test('the device tool set is the eight phone tools', () => {
    expect([...OPENAI_DEVICE_TOOLS].sort()).toEqual(
      ['end_call', 'go_back', 'look_at_screen', 'open_screen', 'press_button', 'scroll', 'set_microphone', 'type_text'],
    );
  });

  test('applies server tool effects without sending output', async () => {
    const { sessions, serverTools } = setup();

    sessions[0].emit({
      type: 'tool-call',
      id: 'fc_3',
      name: 'update_profile',
      args: { nickname: 'Groot' },
    });
    await flush();

    expect(serverTools).toEqual([
      { name: 'update_profile', callId: 'fc_3', args: { nickname: 'Groot' } },
    ]);
    expect(sessions[0].outputs).toEqual([]);
  });

  test('reconnects once on connection_lost with the same call id and ticket', async () => {
    const refreshed: Array<{ callId: string; callTicket?: string }> = [];
    const { sessions, ended, posts } = setup({
      refreshToken: async (call) => {
        refreshed.push(call);
        return token('session-ticket-2');
      },
    });

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();

    expect(refreshed).toEqual([{ callId: 'call-1', callTicket: 'call-ticket-1' }]);
    expect(sessions).toHaveLength(2);
    expect(sessions[1].connected).toBe(true);
    await sessions[1].options.startSession('offer-2');
    expect(posts.at(-1)).toEqual({
      url: '/ai/voice/openai/sessions',
      body: { sdp: 'offer-2', session_ticket: 'session-ticket-2' },
    });
    expect(ended).toEqual([]);

    // The old session is finished: its late events change nothing.
    sessions[0].emit({ type: 'user-transcript', delta: 'stale' });
    sessions[1].emit({ type: 'tool-call', id: 'fc_9', name: 'look_at_screen', args: {} });
    await flush();
    expect(sessions[1].outputs).toEqual([{ callId: 'fc_9', output: 'You are on Stories.' }]);
  });

  test('ends after a second connection loss', async () => {
    const { sessions, ended, refreshes } = setup();

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();
    sessions[1].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();

    expect(refreshes).toHaveLength(1);
    expect(sessions).toHaveLength(2);
    expect(ended).toEqual(['connection_lost']);
  });

  test('a reconnect whose token request fails ends the call', async () => {
    const { sessions, ended } = setup({
      refreshToken: async () => {
        throw new Error('offline');
      },
    });

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();

    expect(sessions).toHaveLength(1);
    expect(ended).toEqual(['connection_lost']);
  });

  test('failed start ends with failed', async () => {
    const { sessions, ended } = setup();

    sessions[0].emit({ type: 'closed', reason: 'failed' });
    await flush();

    expect(ended).toEqual(['failed']);
    expect(sessions).toHaveLength(1);
  });

  test('the provider hanging up ends the call with its reason', () => {
    const { sessions, ended } = setup();

    sessions[0].emit({ type: 'closed', reason: 'remote_hangup' });

    expect(ended).toEqual(['remote_hangup']);
  });

  test('hanging up closes the session and reports nothing back', async () => {
    const { call, sessions, ended } = setup();

    call.hangUp();
    call.hangUp();
    await flush();

    expect(sessions[0].closed).toBe(true);
    expect(ended).toEqual([]);
  });

  test('hanging up during a reconnect does not start a new session', async () => {
    let resolveToken!: (value: OpenAIVoiceLiveToken) => void;
    const { call, sessions, ended } = setup({
      refreshToken: () => new Promise((resolve) => (resolveToken = resolve)),
    });

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    call.hangUp();
    resolveToken(token('session-ticket-2'));
    await flush();

    expect(sessions).toHaveLength(1);
    expect(ended).toEqual([]);
  });

  test('mutes the live session and carries mute across a reconnect', async () => {
    const { call, sessions } = setup();

    call.setMuted(true);
    expect(sessions[0].muted).toEqual([true]);

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();
    expect(sessions[1].muted).toEqual([true]);
  });

  test('a malformed session answer fails the start', async () => {
    const { sessions } = setup({ post: async () => ({ data: {} }) });

    await expect(sessions[0].options.startSession('offer')).rejects.toThrow();
  });
});

describe('startOpenAiVoiceCall logging', () => {
  function logged(overrides: Partial<OpenAiVoiceCallOptions> = {}) {
    let clock = 1_000;
    const events: OpenAiCallLogEvent[] = [];
    const rig = setup({ now: () => clock, log: (event) => events.push(event), ...overrides });
    return { ...rig, events, advance: (ms: number) => (clock += ms) };
  }

  test('logs when the call connects', () => {
    const { sessions, events, advance } = logged();

    advance(800);
    sessions[0].emit({ type: 'connected' });

    expect(events).toEqual([{ type: 'connected', afterMs: 800, reconnect: false }]);
  });

  test('logs each turn when the speaker changes, with the reply delay', () => {
    const { sessions, events, advance } = logged();
    sessions[0].emit({ type: 'connected' });

    advance(1_000);
    sessions[0].emit({ type: 'user-transcript', delta: 'I went ' });
    advance(500);
    sessions[0].emit({ type: 'user-transcript', delta: 'for a walk.' });
    advance(700);
    sessions[0].emit({ type: 'assistant-transcript', delta: 'Lovely' });
    advance(1_200);
    sessions[0].emit({ type: 'assistant-transcript', delta: ', where?' });
    advance(300);
    sessions[0].emit({ type: 'user-transcript', delta: 'By the river.' });

    expect(events.filter((e) => e.type === 'turn')).toEqual([
      { type: 'turn', role: 'user', text: 'I went for a walk.', chars: 18, atMs: 1_000, durationMs: 500 },
      {
        type: 'turn',
        role: 'ai',
        text: 'Lovely, where?',
        chars: 14,
        atMs: 2_200,
        durationMs: 1_200,
        replyAfterMs: 700,
      },
    ]);
  });

  test('logs tool calls with where they ran and whether they worked', async () => {
    const { sessions, events } = logged({
      deviceTools: {
        look_at_screen: () => 'You are on Stories.',
        press_button: () => {
          throw new Error('gone');
        },
      },
    });

    sessions[0].emit({ type: 'tool-call', id: 'fc_1', name: 'look_at_screen', args: {} });
    sessions[0].emit({ type: 'tool-call', id: 'fc_2', name: 'press_button', args: {} });
    sessions[0].emit({ type: 'tool-call', id: 'fc_3', name: 'end_call', args: {} });
    sessions[0].emit({ type: 'tool-call', id: 'fc_4', name: 'update_profile', args: {} });
    await flush();

    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    expect(events.flatMap((e) => (e.type === 'tool' ? [e] : [])).sort(byName)).toEqual([
      { type: 'tool', name: 'end_call', runsOn: 'phone', ok: false },
      { type: 'tool', name: 'look_at_screen', runsOn: 'phone', ok: true },
      { type: 'tool', name: 'press_button', runsOn: 'phone', ok: false },
      { type: 'tool', name: 'update_profile', runsOn: 'server', ok: true },
    ]);
  });

  test('hanging up flushes the last turn and logs a summary', () => {
    const { call, sessions, events, advance } = logged();
    sessions[0].emit({ type: 'connected' });
    advance(1_000);
    sessions[0].emit({ type: 'user-transcript', delta: 'Hi' });
    advance(600);
    sessions[0].emit({ type: 'assistant-transcript', delta: 'Hello!' });
    sessions[0].emit({ type: 'tool-call', id: 'fc_1', name: 'look_at_screen', args: {} });
    advance(2_000);

    call.hangUp();
    call.hangUp();

    expect(events.at(-2)).toMatchObject({ type: 'turn', role: 'ai', text: 'Hello!' });
    expect(events.at(-1)).toEqual({
      type: 'summary',
      endedBy: 'app',
      reason: 'close_requested',
      connected: true,
      durationMs: 3_600,
      userTurns: 1,
      aiTurns: 1,
      userChars: 2,
      aiChars: 6,
      replyAfterMs: [600],
      tools: ['look_at_screen'],
      reconnects: 0,
      tasks: [],
      providerErrors: [],
    });
    expect(events.filter((e) => e.type === 'summary')).toHaveLength(1);
  });

  test('logs a task that waited for the host before Memento spoke', () => {
    const { call, sessions, events, advance } = logged();
    sessions[0].emit({ type: 'connected' });
    sessions[0].emit({ type: 'user-transcript', delta: 'Write this as a reply.' });
    sessions[0].emit({ type: 'task-started', id: 'd1', offsetMs: 9_000 });
    sessions[0].emit({ type: 'assistant-transcript', delta: 'Alright, doing that.' });
    sessions[0].emit({ type: 'task-tool', id: 'd1', name: 'type_text' });
    advance(1_500);
    sessions[0].emit({ type: 'task-answered', id: 'd1' });
    advance(20_000);
    sessions[0].emit({ type: 'user-transcript', delta: 'Are you still there?' });
    advance(800);
    sessions[0].emit({ type: 'assistant-transcript', delta: 'Yeah, done.' });

    const task = {
      delegationId: 'd1',
      offsetMs: 9_000,
      tools: ['type_text'],
      answeredAfterMs: 1_500,
      spokeAfterMs: 20_800,
      hostSpokeFirst: true,
    };
    expect(events.filter((e) => e.type === 'task')).toEqual([{ type: 'task', ...task }]);

    call.hangUp();
    expect(events.at(-1)).toMatchObject({ type: 'summary', tasks: [task] });
  });

  test('logs unspoken tasks and provider errors in the summary', () => {
    const { call, sessions, events } = logged();
    sessions[0].emit({ type: 'task-started', id: 'd1' });
    sessions[0].emit({
      type: 'provider-error',
      code: 'missing_required_parameter',
      message: "Missing required parameter: 'delegation_id'.",
    });

    expect(events).toEqual([
      {
        type: 'provider-error',
        code: 'missing_required_parameter',
        message: "Missing required parameter: 'delegation_id'.",
      },
    ]);
    call.hangUp();
    expect(events.at(-1)).toMatchObject({
      type: 'summary',
      tasks: [
        {
          delegationId: 'd1',
          tools: [],
          answeredAfterMs: null,
          spokeAfterMs: null,
          hostSpokeFirst: false,
        },
      ],
      providerErrors: ['missing_required_parameter'],
    });
  });

  test('the provider ending the call logs a summary with its reason', () => {
    const { sessions, events } = logged();

    sessions[0].emit({ type: 'closed', reason: 'remote_hangup' });

    expect(events.at(-1)).toMatchObject({
      type: 'summary',
      endedBy: 'provider',
      reason: 'remote_hangup',
      connected: false,
      durationMs: null,
    });
  });

  test('a reconnect is logged and counted, not summarised', async () => {
    const { sessions, events } = logged();
    sessions[0].emit({ type: 'connected' });

    sessions[0].emit({ type: 'closed', reason: 'connection_lost' });
    await flush();
    sessions[1].emit({ type: 'connected' });
    sessions[1].emit({ type: 'closed', reason: 'remote_hangup' });

    expect(events.map((e) => e.type)).toEqual(['connected', 'reconnecting', 'connected', 'summary']);
    expect(events[2]).toMatchObject({ reconnect: true });
    expect(events[3]).toMatchObject({ reconnects: 1, reason: 'remote_hangup' });
  });
});

describe('pollVoiceCallEnded', () => {
  test('stops polling once the call has ended', async () => {
    jest.useFakeTimers();
    const answers = [
      { ended: false, story_memory_id: null },
      { ended: true, story_memory_id: 'a'.repeat(24) },
    ];
    let polls = 0;
    const ended: unknown[] = [];
    pollVoiceCallEnded({
      fetchStatus: async () => ({ data: answers[polls++] }),
      onEnded: (status) => ended.push(status),
    });

    for (let i = 0; i < 4; i += 1) {
      jest.advanceTimersByTime(OPENAI_CALL_POLL_INTERVAL_MS);
      await Promise.resolve();
      await Promise.resolve();
    }

    expect(polls).toBe(2);
    expect(ended).toEqual([{ ended: true, storyMemoryId: 'a'.repeat(24) }]);
  });

  test('poll stops after 2 minutes', async () => {
    jest.useFakeTimers();
    let polls = 0;
    const ended: unknown[] = [];
    pollVoiceCallEnded({
      fetchStatus: async () => {
        polls += 1;
        return { data: { ended: false, story_memory_id: null } };
      },
      onEnded: (status) => ended.push(status),
    });

    for (let i = 0; i < 40; i += 1) {
      jest.advanceTimersByTime(OPENAI_CALL_POLL_INTERVAL_MS);
      await Promise.resolve();
      await Promise.resolve();
    }

    expect(OPENAI_CALL_POLL_INTERVAL_MS).toBe(5_000);
    expect(OPENAI_CALL_POLL_MAX_MS).toBe(120_000);
    expect(polls).toBe(24);
    expect(ended).toEqual([]);
  });

  test('keeps polling through failed requests and can be cancelled', async () => {
    jest.useFakeTimers();
    let polls = 0;
    const cancel = pollVoiceCallEnded({
      fetchStatus: async () => {
        polls += 1;
        throw new Error('offline');
      },
      onEnded: () => {},
    });

    for (let i = 0; i < 2; i += 1) {
      jest.advanceTimersByTime(OPENAI_CALL_POLL_INTERVAL_MS);
      await Promise.resolve();
      await Promise.resolve();
    }
    cancel();
    for (let i = 0; i < 4; i += 1) {
      jest.advanceTimersByTime(OPENAI_CALL_POLL_INTERVAL_MS);
      await Promise.resolve();
    }

    expect(polls).toBe(2);
  });
});

describe('voice hook wiring for OpenAI', () => {
  const hookSource = () =>
    Bun.file(new URL('../../hooks/use-voice-mode.ts', import.meta.url)).text();

  test('asks for the token with the call id and branches before any Gemini parse', async () => {
    const source = await hookSource();
    const connect = source.slice(source.indexOf('const connect = useCallback('));

    expect(source).toContain('fetchVoiceToken(tokenMemoryId, tokenCallId)');
    expect(source).toContain('callId,\n      record: callId ?');
    const branch = connect.indexOf("if (parsed.provider === 'openai')");
    expect(branch).toBeGreaterThan(-1);
    expect(branch).toBeLessThan(connect.indexOf('liveToken = parsed;'));
    // The prepared (warm) call is Gemini only: an OpenAI answer is kept for connect().
    const warmUp = source.slice(source.indexOf('const warmUp = useCallback('), source.indexOf('const warmUpRef'));
    expect(warmUp.indexOf("parsed.provider === 'openai'")).toBeLessThan(warmUp.indexOf('openLiveSession('));
  });

  test('hang-up always posts the backup call end and shows the recording toast', async () => {
    const source = await hookSource();
    const disconnect = source.slice(
      source.indexOf('const disconnect = useCallback('),
      source.indexOf('const disconnectRef = useRef(disconnect)'),
    );
    const branch = disconnect.slice(disconnect.indexOf('if (openAiCall) {'));

    expect(branch).toContain('openAiCall.call?.hangUp();');
    expect(branch).toContain('post(voiceCallEndPath(callId), buildVoiceCallEndBody(finalDuration, endMemoryId))');
    expect(branch).toContain('toast(OPENAI_RECORDING_TOAST');
    expect(branch).toContain('pollVoiceCallEnded(');
    // Before the Gemini transcript settle wait and engine stop.
    expect(disconnect.indexOf('if (openAiCall) {')).toBeLessThan(disconnect.indexOf('await wait(TRANSCRIPT_SETTLE_MS)'));
  });

  test('uses the exact failure and recording copy', () => {
    expect(OPENAI_VOICE_FAILURE_MESSAGE).toBe(
      'Voice is having trouble right now. Please try again in a moment.',
    );
    expect(OPENAI_RECORDING_TOAST).toBe('Your call will appear in Stories shortly.');
  });
});
