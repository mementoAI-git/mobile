/**
 * OpenAI GPT-Live voice session over WebRTC. The phone sends its microphone
 * and hears Memento directly over the peer connection; the `oai-events` data
 * channel carries transcripts, tool calls and control messages. Our server
 * creates the session from the offer (`startSession`) and attaches to it, so
 * the OpenAI key never reaches the device.
 */
import type {
  VoiceProviderCloseReason,
  VoiceProviderEffect,
  VoiceProviderSession,
} from './voice-provider-session';

export const OPENAI_EVENTS_CHANNEL = 'oai-events';

/** How long ICE may stay failed or disconnected before the call counts as lost. */
export const OPENAI_ICE_LOSS_GRACE_MS = 5_000;

export interface MediaStreamTrackLike {
  enabled: boolean;
  stop(): void;
}

export interface MediaStreamLike {
  getTracks(): MediaStreamTrackLike[];
  getAudioTracks(): MediaStreamTrackLike[];
}

type EventListenerLike = (event: { data?: unknown }) => void;

export interface DataChannelLike {
  readyState: string;
  send(data: string): void;
  close(): void;
  addEventListener(type: 'open' | 'message' | 'close', listener: EventListenerLike): void;
}

export interface PeerConnectionLike {
  iceConnectionState: string;
  addTrack(track: MediaStreamTrackLike, stream: MediaStreamLike): unknown;
  createDataChannel(label: string): DataChannelLike;
  createOffer(): Promise<{ type: string; sdp?: string }>;
  setLocalDescription(description: { type: string; sdp?: string }): Promise<void>;
  setRemoteDescription(description: { type: 'answer'; sdp: string }): Promise<void>;
  close(): void;
  addEventListener(type: 'iceconnectionstatechange', listener: EventListenerLike): void;
}

/** The slice of `react-native-webrtc` this session uses; tests pass a fake. */
export interface WebRtcLike {
  mediaDevices: { getUserMedia(constraints: { audio: true }): Promise<MediaStreamLike> };
  createPeerConnection(): PeerConnectionLike;
}

export type OpenAiLiveSessionOptions = {
  /**
   * The signed ticket from the voice token. `startSession` posts it with the
   * offer; it is kept here so the caller hands the session everything it needs.
   */
  sessionTicket: string;
  /** Posts the SDP offer to our server and returns OpenAI's answer. */
  startSession: (sdp: string) => Promise<{ sdp: string; sessionId: string }>;
  webrtc?: WebRtcLike;
};

/** Loads the native module only when an OpenAI call starts. */
function loadReactNativeWebRtc(): WebRtcLike {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const rtc = require('react-native-webrtc') as typeof import('react-native-webrtc');
  return {
    mediaDevices: rtc.mediaDevices as unknown as WebRtcLike['mediaDevices'],
    createPeerConnection: () => new rtc.RTCPeerConnection() as unknown as PeerConnectionLike,
  };
}

const CLOSE_REASONS: readonly VoiceProviderCloseReason[] = [
  'close_requested',
  'expired',
  'content',
  'remote_hangup',
  'connection_lost',
  'failed',
];

function closeReason(value: unknown): VoiceProviderCloseReason {
  return CLOSE_REASONS.includes(value as VoiceProviderCloseReason)
    ? (value as VoiceProviderCloseReason)
    : 'remote_hangup';
}

function parseArgs(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string' || !raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

type LiveEvent = {
  type?: unknown;
  delta?: unknown;
  reason?: unknown;
  offset_ms?: unknown;
  delegation_id?: unknown;
  delegation?: { id?: unknown };
  error?: { code?: unknown; message?: unknown };
  event?: {
    type?: unknown;
    item?: { type?: unknown; call_id?: unknown; name?: unknown; arguments?: unknown };
  };
};

export function createOpenAiLiveSession(
  options: OpenAiLiveSessionOptions,
): VoiceProviderSession & { sessionId: string | null } {
  const listeners = new Set<(effect: VoiceProviderEffect) => void>();
  const pending: string[] = [];
  const seenCalls = new Set<string>();
  let peer: PeerConnectionLike | null = null;
  let channel: DataChannelLike | null = null;
  let stream: MediaStreamLike | null = null;
  let muted = false;
  let connected = false;
  let closed = false;
  let iceLossTimer: ReturnType<typeof setTimeout> | null = null;

  const emit = (effect: VoiceProviderEffect) => {
    for (const listener of [...listeners]) listener(effect);
  };

  const send = (message: Record<string, unknown>) => {
    if (closed) return;
    const data = JSON.stringify(message);
    if (channel?.readyState === 'open') channel.send(data);
    else pending.push(data);
  };

  const clearIceLossTimer = () => {
    if (iceLossTimer !== null) clearTimeout(iceLossTimer);
    iceLossTimer = null;
  };

  const finish = (reason: VoiceProviderCloseReason) => {
    if (closed) return;
    closed = true;
    clearIceLossTimer();
    pending.length = 0;
    for (const track of stream?.getTracks() ?? []) track.stop();
    channel?.close();
    peer?.close();
    emit({ type: 'closed', reason });
  };

  const onMessage = (data: unknown) => {
    if (closed || typeof data !== 'string') return;
    let event: LiveEvent;
    try {
      event = JSON.parse(data) as LiveEvent;
    } catch {
      return;
    }
    if (!event || typeof event !== 'object') return;
    switch (event.type) {
      case 'session.input_transcript.delta':
        if (typeof event.delta === 'string') emit({ type: 'user-transcript', delta: event.delta });
        return;
      case 'session.output_transcript.delta':
        if (typeof event.delta === 'string') emit({ type: 'assistant-transcript', delta: event.delta });
        return;
      case 'session.delegation.created': {
        const id = event.delegation?.id;
        if (typeof id !== 'string') return;
        emit({
          type: 'task-started',
          id,
          ...(typeof event.offset_ms === 'number' ? { offsetMs: event.offset_ms } : {}),
        });
        return;
      }
      case 'error':
        emit({
          type: 'provider-error',
          code: typeof event.error?.code === 'string' ? event.error.code : undefined,
          message: typeof event.error?.message === 'string' ? event.error.message : undefined,
        });
        return;
      case 'response.event': {
        const inner = event.event;
        const item = inner?.item;
        const task = typeof event.delegation_id === 'string' ? event.delegation_id : null;
        if (task && inner?.type === 'response.output_item.done' && item?.type === 'message') {
          emit({ type: 'task-answered', id: task });
        }
        if (inner?.type !== 'response.output_item.done' || item?.type !== 'function_call') return;
        if (typeof item.call_id !== 'string' || typeof item.name !== 'string') return;
        if (seenCalls.has(item.call_id)) return;
        seenCalls.add(item.call_id);
        if (task) emit({ type: 'task-tool', id: task, name: item.name });
        emit({ type: 'tool-call', id: item.call_id, name: item.name, args: parseArgs(item.arguments) });
        return;
      }
      case 'session.closed':
        finish(closeReason(event.reason));
        return;
    }
  };

  const onIceState = () => {
    if (closed || !peer) return;
    const state = peer.iceConnectionState;
    if (state === 'failed' || state === 'disconnected') {
      if (iceLossTimer === null) {
        iceLossTimer = setTimeout(() => {
          iceLossTimer = null;
          finish('connection_lost');
        }, OPENAI_ICE_LOSS_GRACE_MS);
      }
    } else {
      clearIceLossTimer();
    }
  };

  const session = {
    sessionId: null as string | null,

    async connect() {
      if (peer || closed) return;
      try {
        const webrtc = options.webrtc ?? loadReactNativeWebRtc();
        const pc = webrtc.createPeerConnection();
        peer = pc;
        pc.addEventListener('iceconnectionstatechange', onIceState);

        const media = await webrtc.mediaDevices.getUserMedia({ audio: true });
        stream = media;
        if (closed) {
          for (const track of media.getTracks()) track.stop();
          return;
        }
        for (const track of media.getAudioTracks()) {
          track.enabled = !muted;
          pc.addTrack(track, media);
        }

        const events = pc.createDataChannel(OPENAI_EVENTS_CHANNEL);
        channel = events;
        events.addEventListener('open', () => {
          if (closed) return;
          for (const data of pending.splice(0)) events.send(data);
          if (!connected) {
            connected = true;
            emit({ type: 'connected' });
          }
        });
        events.addEventListener('message', (event) => onMessage(event.data));
        // The channel closing without a session.closed first means the other
        // side went away; end the call instead of leaving it hanging.
        events.addEventListener('close', () => finish('remote_hangup'));

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const answer = await options.startSession(offer.sdp ?? '');
        if (closed) return;
        session.sessionId = answer.sessionId;
        await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      } catch {
        finish('failed');
      }
    },

    setMuted(next: boolean) {
      muted = next;
      for (const track of stream?.getAudioTracks() ?? []) track.enabled = !next;
      send({ type: next ? 'session.input_audio.mute' : 'session.input_audio.unmute' });
    },

    sendToolOutput(callId: string, output: string) {
      send({
        type: 'response.item.create',
        item: { type: 'function_call_output', call_id: callId, output },
      });
      send({ type: 'response.create' });
    },

    close() {
      if (closed) return;
      if (channel?.readyState === 'open') channel.send(JSON.stringify({ type: 'session.close' }));
      finish('close_requested');
    },

    onEffect(listener: (effect: VoiceProviderEffect) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  return session;
}
