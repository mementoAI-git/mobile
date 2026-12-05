/**
 * One OpenAI GPT-Live voice call, as the voice hook drives it. The call runs
 * over a WebRTC session (openai-live-session.ts); our server attaches to that
 * session, records the turns and runs the server tools. The phone shows the
 * captions, runs the device tools (screen control, call actions) and applies
 * the effects of the server tools. A dropped connection is retried once with a
 * fresh token for the same call.
 */
import endpoint from '@/api/endpoint';

import { createOpenAiLiveSession, type OpenAiLiveSessionOptions } from './openai-live-session';
import { TaskTimeline, type TaskReport } from './openai-task-timeline';
import type { OpenAIVoiceLiveToken } from './voice-live-config';
import type {
  VoiceProviderCloseReason,
  VoiceProviderEffect,
  VoiceProviderSession,
} from './voice-provider-session';
import type { VoiceToolHandler } from './voice-tool-relay';
import { CALL_ACTION_TOOLS } from './voice-call-actions';
import { SCREEN_CONTROL_TOOLS } from '../voice-control/tools';

/**
 * Tools that run on the phone. The server never answers these, so the app
 * must always send an output for them, even without a handler.
 */
export const OPENAI_DEVICE_TOOLS: readonly string[] = [...CALL_ACTION_TOOLS, ...SCREEN_CONTROL_TOOLS];

/** Shown when an OpenAI call cannot start or fails outright. */
export const OPENAI_VOICE_FAILURE_MESSAGE =
  'Voice is having trouble right now. Please try again in a moment.';

/** Shown at hang-up when the call is being recorded (the server saves it). */
export const OPENAI_RECORDING_TOAST = 'Your call will appear in Stories shortly.';

/** How often, and for how long, the app asks whether the server finished the call. */
export const OPENAI_CALL_POLL_INTERVAL_MS = 5_000;
export const OPENAI_CALL_POLL_MAX_MS = 2 * 60_000;

/** The model is told this when a device tool fails, so it never waits on it. */
export const DEVICE_TOOL_FAILED =
  'That did not work on the phone. Tell the host and carry on.';

export type ApiPost = (url: string, body: unknown) => Promise<unknown>;

type OpenAiSession = VoiceProviderSession & { readonly sessionId: string | null };

/**
 * What a call reports for debugging. Times are in ms; `atMs` and `durationMs`
 * in the summary count from when the call connected.
 */
export type OpenAiCallLogEvent =
  | { type: 'connected'; afterMs: number; reconnect: boolean }
  | { type: 'reconnecting' }
  | {
      type: 'turn';
      role: 'user' | 'ai';
      text: string;
      chars: number;
      atMs: number;
      durationMs: number;
      /** Memento's turns: from the host's last words to Memento's first. */
      replyAfterMs?: number;
    }
  | { type: 'tool'; name: string; runsOn: 'phone' | 'server'; ok: boolean }
  /** A delegated task, once Memento spoke after its answer (or the call ended). */
  | ({ type: 'task' } & TaskReport)
  | { type: 'provider-error'; code?: string; message?: string }
  | {
      type: 'summary';
      /** 'app' when the app hung up (goodbye, end_call, the hang-up button). */
      endedBy: 'app' | 'provider';
      reason: VoiceProviderCloseReason;
      connected: boolean;
      durationMs: number | null;
      userTurns: number;
      aiTurns: number;
      userChars: number;
      aiChars: number;
      replyAfterMs: number[];
      tools: string[];
      reconnects: number;
      tasks: TaskReport[];
      /** Codes of the errors GPT-Live sent during the call. */
      providerErrors: string[];
    };

export type OpenAiVoiceCallOptions = {
  token: OpenAIVoiceLiveToken;
  /** The app's id for this call, the one the token was asked for with. */
  callId: string;
  post: ApiPost;
  /**
   * A fresh token for this call after the connection dropped: the same
   * call_ticket and call_id. Must reject unless the answer is OpenAI.
   */
  refreshToken: (call: { callId: string; callTicket?: string }) => Promise<OpenAIVoiceLiveToken>;
  /** Tools that run on the phone; their output goes back to the model. */
  deviceTools: Record<string, VoiceToolHandler>;
  /**
   * Any other tool already ran on the server. Posting it again with the same
   * call id returns the stored result, whose effects the app applies.
   */
  applyServerToolEffects: (
    name: string,
    callId: string,
    args: Record<string, unknown>,
  ) => Promise<void>;
  onCaption: (role: 'user' | 'ai', delta: string) => void;
  /** The data channel is open: the call is live. Again after a reconnect. */
  onConnected?: () => void;
  /** The call ended on its own (not by hangUp). */
  onEnded: (reason: VoiceProviderCloseReason) => void;
  /** Turns, tool calls and a summary at the end, for debugging. */
  log?: (event: OpenAiCallLogEvent) => void;
  /** Tests pass a fake. */
  createSession?: (options: OpenAiLiveSessionOptions) => OpenAiSession;
  now?: () => number;
};

type OpenTurn = { role: 'user' | 'ai'; text: string; firstAt: number; lastAt: number };

/** Groups caption deltas into turns and keeps the call's totals for the summary. */
function createCallLog(log: ((event: OpenAiCallLogEvent) => void) | undefined, now: () => number) {
  const startedAt = now();
  let connectedAt: number | null = null;
  let turn: OpenTurn | null = null;
  let lastUserAt: number | null = null;
  const totals = { userTurns: 0, aiTurns: 0, userChars: 0, aiChars: 0, reconnects: 0 };
  const replyAfterMs: number[] = [];
  const tools: string[] = [];
  const timeline = new TaskTimeline(now);
  const tasks: TaskReport[] = [];
  const providerErrors: string[] = [];
  const emit = (event: OpenAiCallLogEvent) => {
    try {
      log?.(event);
    } catch {
      // Logging never breaks the call.
    }
  };
  const reportTasks = (reports: TaskReport[]) => {
    for (const report of reports) {
      tasks.push(report);
      emit({ type: 'task', ...report });
    }
  };

  const flushTurn = () => {
    if (!turn) return;
    const { role, text, firstAt, lastAt } = turn;
    turn = null;
    const event: Extract<OpenAiCallLogEvent, { type: 'turn' }> = {
      type: 'turn',
      role,
      text,
      chars: text.length,
      atMs: firstAt - (connectedAt ?? startedAt),
      durationMs: lastAt - firstAt,
    };
    if (role === 'user') {
      totals.userTurns += 1;
      totals.userChars += text.length;
      lastUserAt = lastAt;
    } else {
      totals.aiTurns += 1;
      totals.aiChars += text.length;
      if (lastUserAt !== null) {
        event.replyAfterMs = firstAt - lastUserAt;
        replyAfterMs.push(event.replyAfterMs);
        lastUserAt = null;
      }
    }
    emit(event);
  };

  return {
    connected(reconnect: boolean) {
      const at = now();
      if (connectedAt === null) connectedAt = at;
      emit({ type: 'connected', afterMs: at - startedAt, reconnect });
    },
    reconnecting() {
      totals.reconnects += 1;
      emit({ type: 'reconnecting' });
    },
    caption(role: 'user' | 'ai', delta: string) {
      if (delta.trim()) reportTasks(timeline.speech(role));
      const at = now();
      if (turn && turn.role !== role) flushTurn();
      if (turn) {
        turn.text += delta;
        turn.lastAt = at;
      } else {
        turn = { role, text: delta, firstAt: at, lastAt: at };
      }
    },
    toolCalled(name: string) {
      tools.push(name);
    },
    tool(name: string, runsOn: 'phone' | 'server', ok: boolean) {
      emit({ type: 'tool', name, runsOn, ok });
    },
    taskStarted(id: string, offsetMs?: number) {
      timeline.started(id, offsetMs);
    },
    taskTool(id: string, name: string) {
      timeline.tool(id, name);
    },
    taskAnswered(id: string) {
      timeline.answered(id);
    },
    providerError(code: string | undefined, message: string | undefined) {
      providerErrors.push(code ?? 'unknown');
      emit({ type: 'provider-error', code, message });
    },
    summary(endedBy: 'app' | 'provider', reason: VoiceProviderCloseReason) {
      flushTurn();
      reportTasks(timeline.flush());
      emit({
        type: 'summary',
        endedBy,
        reason,
        connected: connectedAt !== null,
        durationMs: connectedAt === null ? null : now() - connectedAt,
        ...totals,
        replyAfterMs: [...replyAfterMs],
        tools: [...tools],
        tasks: [...tasks],
        providerErrors: [...providerErrors],
      });
    },
  };
}

export type OpenAiVoiceCall = {
  setMuted(muted: boolean): void;
  /** Ends the call from the app. Does not call onEnded. */
  hangUp(): void;
};

function parseSessionAnswer(response: unknown): { sdp: string; sessionId: string } {
  const data = (response as { data?: { sdp?: unknown; session_id?: unknown } } | null)?.data;
  if (typeof data?.sdp !== 'string' || !data.sdp || typeof data.session_id !== 'string') {
    throw new Error('Voice session answer was not returned');
  }
  return { sdp: data.sdp, sessionId: data.session_id };
}

export function startOpenAiVoiceCall(o: OpenAiVoiceCallOptions): OpenAiVoiceCall {
  const createSession = o.createSession ?? createOpenAiLiveSession;
  let current: OpenAiSession | null = null;
  let unsubscribe: (() => void) | null = null;
  let ended = false;
  let reconnected = false;
  let muted = false;
  let callTicket = o.token.callTicket;
  let everConnected = false;
  const callLog = createCallLog(o.log, o.now ?? Date.now);

  const end = (reason: VoiceProviderCloseReason) => {
    if (ended) return;
    ended = true;
    unsubscribe?.();
    unsubscribe = null;
    callLog.summary('provider', reason);
    o.onEnded(reason);
  };

  const isLive = (session: OpenAiSession) => () => !ended && current === session;

  const runTool = async (
    session: OpenAiSession,
    call: Extract<VoiceProviderEffect, { type: 'tool-call' }>,
  ) => {
    const handler = Object.prototype.hasOwnProperty.call(o.deviceTools, call.name)
      ? o.deviceTools[call.name]
      : undefined;
    if (handler) {
      let output: string;
      let ok = true;
      try {
        output = await handler(call.args, { callId: call.id, isLive: isLive(session) });
      } catch {
        output = DEVICE_TOOL_FAILED;
        ok = false;
      }
      callLog.tool(call.name, 'phone', ok);
      if (isLive(session)()) session.sendToolOutput(call.id, output);
      return;
    }
    if (OPENAI_DEVICE_TOOLS.includes(call.name)) {
      // A device tool this call has no handler for: answer, so the model never waits.
      callLog.tool(call.name, 'phone', false);
      if (isLive(session)()) session.sendToolOutput(call.id, DEVICE_TOOL_FAILED);
      return;
    }
    let ok = true;
    try {
      await o.applyServerToolEffects(call.name, call.id, call.args);
    } catch {
      // The server already answered the model; only the app's refresh is lost.
      ok = false;
    }
    callLog.tool(call.name, 'server', ok);
  };

  const onClosed = async (reason: VoiceProviderCloseReason) => {
    if (ended) return;
    if (reason !== 'connection_lost' || reconnected) {
      end(reason);
      return;
    }
    reconnected = true;
    callLog.reconnecting();
    let next: OpenAIVoiceLiveToken;
    try {
      next = await o.refreshToken({ callId: o.callId, callTicket });
    } catch {
      end('connection_lost');
      return;
    }
    if (ended) return;
    begin(next);
  };

  const begin = (token: OpenAIVoiceLiveToken) => {
    unsubscribe?.();
    if (token.callTicket) callTicket = token.callTicket;
    const session = createSession({
      sessionTicket: token.sessionTicket,
      startSession: async (sdp) =>
        parseSessionAnswer(
          await o.post(endpoint.voiceOpenAiSessions, { sdp, session_ticket: token.sessionTicket }),
        ),
    });
    current = session;
    unsubscribe = session.onEffect((effect) => {
      if (ended || current !== session) return;
      switch (effect.type) {
        case 'connected':
          callLog.connected(everConnected);
          everConnected = true;
          o.onConnected?.();
          return;
        case 'user-transcript':
          callLog.caption('user', effect.delta);
          o.onCaption('user', effect.delta);
          return;
        case 'assistant-transcript':
          callLog.caption('ai', effect.delta);
          o.onCaption('ai', effect.delta);
          return;
        case 'tool-call':
          callLog.toolCalled(effect.name);
          void runTool(session, effect);
          return;
        case 'task-started':
          callLog.taskStarted(effect.id, effect.offsetMs);
          return;
        case 'task-tool':
          callLog.taskTool(effect.id, effect.name);
          return;
        case 'task-answered':
          callLog.taskAnswered(effect.id);
          return;
        case 'provider-error':
          callLog.providerError(effect.code, effect.message);
          return;
        case 'closed':
          void onClosed(effect.reason);
          return;
      }
    });
    if (muted) session.setMuted(true);
    void session.connect();
  };

  begin(o.token);

  return {
    setMuted(next: boolean) {
      muted = next;
      if (!ended) current?.setMuted(next);
    },
    hangUp() {
      if (ended) return;
      ended = true;
      unsubscribe?.();
      unsubscribe = null;
      current?.close();
      callLog.summary('app', 'close_requested');
    },
  };
}

export type VoiceCallStatus = { ended: boolean; storyMemoryId: string | null };

function parseVoiceCallStatus(response: unknown): VoiceCallStatus | null {
  const data = (response as { data?: { ended?: unknown; story_memory_id?: unknown } } | null)?.data;
  if (!data || typeof data.ended !== 'boolean') return null;
  return {
    ended: data.ended,
    storyMemoryId: typeof data.story_memory_id === 'string' ? data.story_memory_id : null,
  };
}

/**
 * Asks GET /ai/voice/calls/:id every 5 s, for up to 2 minutes, until the
 * server says the call ended (its turns and recording are saved). Returns a
 * cancel function.
 */
export function pollVoiceCallEnded(o: {
  fetchStatus: () => Promise<unknown>;
  onEnded: (status: VoiceCallStatus) => void;
  intervalMs?: number;
  maxMs?: number;
}): () => void {
  const intervalMs = o.intervalMs ?? OPENAI_CALL_POLL_INTERVAL_MS;
  const maxPolls = Math.floor((o.maxMs ?? OPENAI_CALL_POLL_MAX_MS) / intervalMs);
  let polls = 0;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const schedule = () => {
    if (cancelled || polls >= maxPolls) return;
    timer = setTimeout(() => {
      timer = null;
      polls += 1;
      o.fetchStatus().then(
        (response) => {
          if (cancelled) return;
          const status = parseVoiceCallStatus(response);
          if (status?.ended) {
            cancelled = true;
            o.onEnded(status);
            return;
          }
          schedule();
        },
        () => schedule(),
      );
    }, intervalMs);
  };
  schedule();

  return () => {
    cancelled = true;
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
}
