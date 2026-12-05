import { create } from 'zustand';

export const CALL_IN_PROGRESS_MESSAGE = 'You’re already on a call with Memento. End it to start another.';
export const CALL_ENDING_MESSAGE = 'Your last call is still ending. Try again in a moment.';
export const CALL_DURING_RECORDING_MESSAGE = 'You’re recording. Stop the recording to start a call.';

/**
 * Why a new call can't start right now, or null when it can. One call at a time: a
 * call that is connecting, live or hanging up holds the microphone, and so does a
 * story recording.
 */
export function callBlockReason(
  voice: { isConnected: boolean; isConnecting: boolean; isEnding: boolean },
  recordingBusy: boolean,
): string | null {
  if (voice.isEnding) return CALL_ENDING_MESSAGE;
  if (voice.isConnected || voice.isConnecting) return CALL_IN_PROGRESS_MESSAGE;
  if (recordingBusy) return CALL_DURING_RECORDING_MESSAGE;
  return null;
}

/**
 * Who holds the microphone right now, so code outside the call and recorder (chat
 * dictation, other recorders, narration, music) can check or step aside. A WebRTC call
 * isn't visible to the audio library's own "recording ongoing" check.
 */
export const useMicrophoneStore = create<{ call: boolean; recordings: number }>(() => ({ call: false, recordings: 0 }));

export function setMicrophoneHolder(holder: 'call', holding: boolean): void {
  useMicrophoneStore.setState({ [holder]: holding });
}

/** A story recording took (true) or let go of (false) the microphone. Counted: recorders are separate. */
export function noteRecordingHolder(holding: boolean): void {
  useMicrophoneStore.setState((state) => ({ recordings: Math.max(0, state.recordings + (holding ? 1 : -1)) }));
}

export const MICROPHONE_IN_CALL_MESSAGE = 'You’re on a call with Memento. End the call to use the microphone.';
export const MICROPHONE_RECORDING_MESSAGE = 'You’re recording. Stop the recording to use the microphone.';

/** Why the microphone can't be used for something new, or null. */
export function microphoneBusyMessage(): string | null {
  const { call, recordings } = useMicrophoneStore.getState();
  if (call) return MICROPHONE_IN_CALL_MESSAGE;
  if (recordings > 0) return MICROPHONE_RECORDING_MESSAGE;
  return null;
}

/** Free plan with no voice minutes left this month (from the last usage the app fetched). */
export function freeVoiceUsedUp(usage: { freeLimitSeconds: number | null; freeLeftSeconds: number | null } | undefined): boolean {
  return Boolean(usage && usage.freeLimitSeconds !== null && usage.freeLeftSeconds !== null && usage.freeLeftSeconds <= 0);
}
