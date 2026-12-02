import type { VoiceLanguageCode } from './voice-language';
import { parseVoiceCallTime, type VoiceCallTime } from './voice-call-limit';
import type { LiveConnectConfig, Modality } from '@google/genai/web';

/**
 * Response modality for live sessions. Kept as a literal (instead of a
 * `Modality` value import) so `@google/genai/web` stays out of the startup
 * bundle — the SDK is loaded dynamically when a voice session opens.
 * Must match `Modality.AUDIO` ("AUDIO") in the installed SDK release.
 */
const AUDIO_MODALITY: LiveConnectConfig['responseModalities'] = ['AUDIO' as Modality];

export type GeminiVoiceLiveToken = {
  provider: 'gemini';
  token: string;
  /** Present when the call is limited (VOICE_MAX_CALL_MINUTES, or the free plan's monthly minutes). */
  callTime?: VoiceCallTime;
  /** The call's signed ticket, sent on every call (limited or not) for reconnects and usage check-ins. */
  callTicket?: string;
  model: string;
  voiceName: string;
  systemInstruction?: string;
  greetingInstruction?: string;
  memoryId?: string;
  /** True when the API records voice turns via POST /ai/voice/turns. */
  supportsVoiceTurns: boolean;
  /** Tools the API locked into this session, for example ['search_memories']. */
  tools?: string[];
  /** Tools to forward to POST /ai/voice/tools/:name. Empty on older APIs. */
  serverTools: string[];
  /** Server device policy. Undefined on APIs that predate it. */
  speakerFullDuplex?: boolean;
  /** Turn detection the API locked into the session. Undefined on older APIs. */
  turnDetection?: VoiceTurnDetection;
};

/** The API's answer for an OpenAI call: no token, a signed session ticket instead. */
export type OpenAIVoiceLiveToken = {
  provider: 'openai';
  /** Handed back unchanged when the call opens. */
  sessionTicket: string;
  model: string;
  voiceName: string;
  greetingInstruction?: string;
  memoryId?: string;
  supportsVoiceTurns: boolean;
  tools?: string[];
  serverTools: string[];
  speakerFullDuplex?: boolean;
  callTime?: VoiceCallTime;
  callTicket?: string;
};

export type VoiceLiveToken = GeminiVoiceLiveToken | OpenAIVoiceLiveToken;

export type VoiceTurnDetection = {
  variant?: string;
  silenceDurationMs?: number;
  prefixPaddingMs?: number;
};

function finiteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseTurnDetection(value: unknown): VoiceTurnDetection | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const detection = value as Record<string, unknown>;
  return {
    variant: nonEmptyString(detection.variant) ? detection.variant : undefined,
    silenceDurationMs: finiteNumber(detection.silenceDurationMs),
    prefixPaddingMs: finiteNumber(detection.prefixPaddingMs),
  };
}

export const LEGACY_LIVE_MODEL =
  'gemini-2.5-flash-native-audio-preview-09-2025';

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function stringList(value: unknown, pattern?: RegExp): string[] | undefined {
  return Array.isArray(value)
    ? value.filter(
        (item): item is string => typeof item === 'string' && (!pattern || pattern.test(item)),
      )
    : undefined;
}

/** For callers that only open Gemini sessions (they never ask for openai_live). */
export function parseGeminiVoiceLiveToken(
  data: unknown,
  fallbackVoiceName: string,
): GeminiVoiceLiveToken {
  const parsed = parseVoiceLiveToken(data, fallbackVoiceName);
  if (parsed.provider !== 'gemini') throw new Error('Voice session provider was not expected');
  return parsed;
}

export function parseVoiceLiveToken(
  data: unknown,
  fallbackVoiceName: string,
): VoiceLiveToken {
  const response = data && typeof data === 'object'
    ? data as Record<string, unknown>
    : {};
  const openai = response.provider === 'openai';
  if (!openai && !nonEmptyString(response.token)) {
    throw new Error('Voice session token was not returned');
  }

  const live = response.live && typeof response.live === 'object'
    ? response.live as Record<string, unknown>
    : {};
  const voice = live.voice && typeof live.voice === 'object'
    ? live.voice as Record<string, unknown>
    : {};

  if (openai) {
    if (!nonEmptyString(response.session_ticket)) {
      throw new Error('Voice session ticket was not returned');
    }
    return {
      provider: 'openai',
      sessionTicket: response.session_ticket,
      model: nonEmptyString(live.model) ? live.model : '',
      voiceName: nonEmptyString(voice.name) ? voice.name : fallbackVoiceName,
      greetingInstruction: nonEmptyString(response.greetingInstruction)
        ? response.greetingInstruction
        : undefined,
      memoryId:
        nonEmptyString(response.memoryId) && /^[0-9a-fA-F]{24}$/.test(response.memoryId)
          ? response.memoryId
          : undefined,
      supportsVoiceTurns: nonEmptyString(response.promptVersion),
      tools: stringList(response.tools),
      serverTools: stringList(response.serverTools, /^[a-z_]{1,64}$/) ?? [],
      speakerFullDuplex:
        typeof response.speakerFullDuplex === 'boolean' ? response.speakerFullDuplex : undefined,
      callTime: parseVoiceCallTime(response),
      callTicket:
        typeof response.call_ticket === 'string' && response.call_ticket
          ? response.call_ticket
          : undefined,
    };
  }

  return {
    provider: 'gemini',
    token: response.token as string,
    model: nonEmptyString(live.model) ? live.model : LEGACY_LIVE_MODEL,
    voiceName: nonEmptyString(voice.name) ? voice.name : fallbackVoiceName,
    systemInstruction: nonEmptyString(response.systemInstruction)
      ? (response.systemInstruction as string)
      : undefined,
    greetingInstruction: nonEmptyString(response.greetingInstruction)
      ? response.greetingInstruction
      : undefined,
    memoryId:
      nonEmptyString(response.memoryId) && /^[0-9a-fA-F]{24}$/.test(response.memoryId)
        ? response.memoryId
        : undefined,
    supportsVoiceTurns: nonEmptyString(response.promptVersion),
    tools: Array.isArray(response.tools)
      ? response.tools.filter((tool): tool is string => typeof tool === 'string')
      : undefined,
    serverTools: Array.isArray(response.serverTools)
      ? response.serverTools.filter(
          (tool): tool is string => typeof tool === 'string' && /^[a-z_]{1,64}$/.test(tool),
        )
      : [],
    speakerFullDuplex:
      typeof response.speakerFullDuplex === 'boolean' ? response.speakerFullDuplex : undefined,
    turnDetection: parseTurnDetection(response.turnDetection),
    callTime: parseVoiceCallTime(response),
    callTicket: typeof response.call_ticket === 'string' && response.call_ticket ? response.call_ticket : undefined,
  };
}

/**
 * The config the SDK requires when connecting. The ephemeral token locks the
 * real session config on the server (prompt, voice, turn detection, tools),
 * and Gemini ignores this one, so it only names the voice and transcription.
 */
export function buildGeminiLiveConfig(voiceName: string, languageCode?: VoiceLanguageCode): LiveConnectConfig {
  return {
    responseModalities: AUDIO_MODALITY,
    speechConfig: {
      ...(languageCode ? { languageCode } : {}),
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName },
      },
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  };
}
