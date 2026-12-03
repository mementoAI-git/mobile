import { afterEach, describe, expect, jest, test } from 'bun:test';

import {
  OPENAI_EVENTS_CHANNEL,
  OPENAI_ICE_LOSS_GRACE_MS,
  createOpenAiLiveSession,
  type WebRtcLike,
} from './openai-live-session';
import type { VoiceProviderEffect } from './voice-provider-session';

type Listener = (event: { data?: unknown }) => void;

function listeners() {
  const map = new Map<string, Listener[]>();
  return {
    add(type: string, listener: Listener) {
      map.set(type, [...(map.get(type) ?? []), listener]);
    },
    emit(type: string, event: { data?: unknown } = {}) {
      for (const listener of map.get(type) ?? []) listener(event);
    },
  };
}

function fakeWebRtc() {
  const track = { kind: 'audio', enabled: true, stopped: false, stop() { this.stopped = true; } };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const channelEvents = listeners();
  const peerEvents = listeners();
  const channel = {
    label: '',
    readyState: 'connecting' as string,
    sent: [] as unknown[],
    closed: false,
    send(data: string) {
      this.sent.push(JSON.parse(data));
    },
    close() {
      this.closed = true;
    },
    addEventListener: channelEvents.add,
  };
  const peer = {
    addedTracks: [] as unknown[],
    local: null as unknown,
    remote: null as unknown,
    closed: false,
    iceConnectionState: 'new',
    addTrack(t: unknown) {
      this.addedTracks.push(t);
    },
    createDataChannel(label: string) {
      channel.label = label;
      return channel;
    },
    async createOffer() {
      return { type: 'offer', sdp: 'offer-sdp' };
    },
    async setLocalDescription(description: unknown) {
      this.local = description;
    },
    async setRemoteDescription(description: unknown) {
      this.remote = description;
    },
    close() {
      this.closed = true;
    },
    addEventListener: peerEvents.add,
  };
  const constraints: unknown[] = [];
  const webrtc: WebRtcLike = {
    mediaDevices: {
      async getUserMedia(c) {
        constraints.push(c);
        return stream;
      },
    },
    createPeerConnection: () => peer,
  };
  return {
    webrtc,
    track,
    channel,
    peer,
    constraints,
    openChannel() {
      channel.readyState = 'open';
      channelEvents.emit('open');
    },
    message(payload: unknown) {
      channelEvents.emit('message', { data: JSON.stringify(payload) });
    },
    closeChannel() {
      channel.readyState = 'closed';
      channelEvents.emit('close');
    },
    ice(state: string) {
      peer.iceConnectionState = state;
      peerEvents.emit('iceconnectionstatechange');
    },
  };
}

function setup(startSession?: (sdp: string) => Promise<{ sdp: string; sessionId: string }>) {
  const rtc = fakeWebRtc();
  const offers: string[] = [];
  const session = createOpenAiLiveSession({
    sessionTicket: 'ticket-1',
    startSession:
      startSession ??
      (async (sdp) => {
        offers.push(sdp);
        return { sdp: 'answer-sdp', sessionId: 'sess_1' };
      }),
    webrtc: rtc.webrtc,
  });
  const effects: VoiceProviderEffect[] = [];
  session.onEffect((effect) => effects.push(effect));
  return { rtc, session, effects, offers };
}

afterEach(() => {
  jest.useRealTimers();
});

describe('createOpenAiLiveSession', () => {
  test('posts the offer and applies the answer', async () => {
    const { rtc, session, offers } = setup();

    await session.connect();

    expect(rtc.constraints).toEqual([{ audio: true }]);
    expect(rtc.peer.addedTracks).toEqual([rtc.track]);
    expect(rtc.channel.label).toBe(OPENAI_EVENTS_CHANNEL);
    expect(rtc.peer.local).toEqual({ type: 'offer', sdp: 'offer-sdp' });
    expect(offers).toEqual(['offer-sdp']);
    expect(rtc.peer.remote).toEqual({ type: 'answer', sdp: 'answer-sdp' });
    expect(session.sessionId).toBe('sess_1');
  });

  test('reports connected once the events channel opens', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    expect(effects).toEqual([]);

    rtc.openChannel();

    expect(effects).toEqual([{ type: 'connected' }]);
  });

  test('maps transcript deltas', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.message({ type: 'session.input_transcript.delta', delta: 'Hello ' });
    rtc.message({ type: 'session.output_transcript.delta', delta: 'Hi there' });
    rtc.message({ type: 'session.usage.updated', usage: { seconds: 3 } });

    expect(effects.slice(1)).toEqual([
      { type: 'user-transcript', delta: 'Hello ' },
      { type: 'assistant-transcript', delta: 'Hi there' },
    ]);
  });

  test('maps a function call to tool-call', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    const call = {
      type: 'response.event',
      event: {
        type: 'response.output_item.done',
        item: { type: 'function_call', call_id: 'call_1', name: 'open_screen', arguments: '{"screen":"stories"}' },
      },
    };
    rtc.message(call);
    rtc.message(call);
    rtc.message({
      type: 'response.event',
      event: { type: 'response.output_item.done', item: { type: 'message' } },
    });

    expect(effects.slice(1)).toEqual([
      { type: 'tool-call', id: 'call_1', name: 'open_screen', args: { screen: 'stories' } },
    ]);
  });

  test('reports delegated tasks: start, tools and answer', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.message({
      type: 'session.delegation.created',
      offset_ms: 16200,
      delegation: { id: 'd1', type: 'delegation', target: 'responses' },
    });
    rtc.message({
      type: 'response.event',
      delegation_id: 'd1',
      event: {
        type: 'response.output_item.done',
        item: { type: 'function_call', call_id: 'call_1', name: 'type_text', arguments: '{}' },
      },
    });
    rtc.message({
      type: 'response.event',
      delegation_id: 'd1',
      event: { type: 'response.output_item.done', item: { type: 'message' } },
    });

    expect(effects.slice(1)).toEqual([
      { type: 'task-started', id: 'd1', offsetMs: 16200 },
      { type: 'task-tool', id: 'd1', name: 'type_text' },
      { type: 'tool-call', id: 'call_1', name: 'type_text', args: {} },
      { type: 'task-answered', id: 'd1' },
    ]);
  });

  test('reports GPT-Live error events', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.message({
      type: 'error',
      error: {
        type: 'invalid_request_error',
        code: 'missing_required_parameter',
        message: "Missing required parameter: 'delegation_id'.",
        param: 'delegation_id',
      },
    });

    expect(effects.slice(1)).toEqual([
      {
        type: 'provider-error',
        code: 'missing_required_parameter',
        message: "Missing required parameter: 'delegation_id'.",
      },
    ]);
  });

  test('sends function output then response.create', async () => {
    const { rtc, session } = setup();
    await session.connect();
    rtc.openChannel();

    session.sendToolOutput('call_1', '{"text":"done"}');

    expect(rtc.channel.sent).toEqual([
      {
        type: 'response.item.create',
        item: { type: 'function_call_output', call_id: 'call_1', output: '{"text":"done"}' },
      },
      { type: 'response.create' },
    ]);
  });

  test('mute sends session.input_audio.mute and disables the track', async () => {
    const { rtc, session } = setup();
    await session.connect();
    rtc.openChannel();

    session.setMuted(true);
    expect(rtc.channel.sent).toEqual([{ type: 'session.input_audio.mute' }]);
    expect(rtc.track.enabled).toBe(false);

    session.setMuted(false);
    expect(rtc.channel.sent).toEqual([
      { type: 'session.input_audio.mute' },
      { type: 'session.input_audio.unmute' },
    ]);
    expect(rtc.track.enabled).toBe(true);
  });

  test('holds messages sent before the channel opens', async () => {
    const { rtc, session } = setup();
    await session.connect();

    session.setMuted(true);
    expect(rtc.channel.sent).toEqual([]);

    rtc.openChannel();
    expect(rtc.channel.sent).toEqual([{ type: 'session.input_audio.mute' }]);
  });

  test('maps session.closed to closed with its reason', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.message({ type: 'session.closed', reason: 'expired' });

    expect(effects.slice(1)).toEqual([{ type: 'closed', reason: 'expired' }]);
    expect(rtc.peer.closed).toBe(true);
    expect(rtc.track.stopped).toBe(true);
  });

  test('startSession rejection closes with failed', async () => {
    const { rtc, session, effects } = setup(async () => {
      throw new Error('quota');
    });

    await session.connect();

    expect(effects).toEqual([{ type: 'closed', reason: 'failed' }]);
    expect(rtc.peer.closed).toBe(true);
    expect(rtc.track.stopped).toBe(true);
    expect(session.sessionId).toBeNull();
  });

  test('ICE failure for 5 s closes with connection_lost', async () => {
    jest.useFakeTimers();
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.ice('disconnected');
    jest.advanceTimersByTime(OPENAI_ICE_LOSS_GRACE_MS - 1);
    expect(effects).toEqual([{ type: 'connected' }]);

    rtc.ice('connected');
    jest.advanceTimersByTime(OPENAI_ICE_LOSS_GRACE_MS);
    expect(effects).toEqual([{ type: 'connected' }]);

    rtc.ice('failed');
    jest.advanceTimersByTime(OPENAI_ICE_LOSS_GRACE_MS);
    expect(OPENAI_ICE_LOSS_GRACE_MS).toBe(5_000);
    expect(effects).toEqual([{ type: 'connected' }, { type: 'closed', reason: 'connection_lost' }]);
    expect(rtc.peer.closed).toBe(true);
  });

  test('close asks OpenAI to end the session and reports close_requested once', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    session.close();
    session.close();
    rtc.message({ type: 'session.closed', reason: 'close_requested' });

    expect(rtc.channel.sent).toEqual([{ type: 'session.close' }]);
    expect(effects).toEqual([{ type: 'connected' }, { type: 'closed', reason: 'close_requested' }]);
    expect(rtc.peer.closed).toBe(true);
  });

  test('an unexpected data-channel close ends the session as remote_hangup', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    rtc.closeChannel();

    expect(effects).toEqual([{ type: 'connected' }, { type: 'closed', reason: 'remote_hangup' }]);
    expect(rtc.peer.closed).toBe(true);
    expect(rtc.track.stopped).toBe(true);
  });

  test('the channel closing after close() reports nothing more', async () => {
    const { rtc, session, effects } = setup();
    await session.connect();
    rtc.openChannel();

    session.close();
    rtc.closeChannel();

    expect(effects).toEqual([{ type: 'connected' }, { type: 'closed', reason: 'close_requested' }]);
  });
});
