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
  /** Tests pass a fake. */
  createSession?: (options: OpenAiLiveSessionOptions) => OpenAiSession;
};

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

  const end = (reason: VoiceProviderCloseReason) => {
    if (ended) return;
    ended = true;
    unsubscribe?.();
    unsubscribe = null;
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
      try {
        output = await handler(call.args, { callId: call.id, isLive: isLive(session) });
      } catch {
        output = DEVICE_TOOL_FAILED;
      }
      if (isLive(session)()) session.sendToolOutput(call.id, output);
      return;
    }
    if (OPENAI_DEVICE_TOOLS.includes(call.name)) {
      // A device tool this call has no handler for: answer, so the model never waits.
      if (isLive(session)()) session.sendToolOutput(call.id, DEVICE_TOOL_FAILED);
      return;
    }
    try {
      await o.applyServerToolEffects(call.name, call.id, call.args);
    } catch {
      // The server already answered the model; only the app's refresh is lost.
    }
  };

  const onClosed = async (reason: VoiceProviderCloseReason) => {
    if (ended) return;
    if (reason !== 'connection_lost' || reconnected) {
      end(reason);
      return;
    }
    reconnected = true;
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
          o.onConnected?.();
          return;
        case 'user-transcript':
          o.onCaption('user', effect.delta);
          return;
        case 'assistant-transcript':
          o.onCaption('ai', effect.delta);
          return;
        case 'tool-call':
          void runTool(session, effect);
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
