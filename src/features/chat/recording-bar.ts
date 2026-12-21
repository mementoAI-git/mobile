/** A 2pt bar and the 2pt gap after it. */
export const RECORDING_BAR_STEP = 4;
/** Enough bars to fill the widest composer; narrower ones show the latest of them. */
const MAX_BARS = 260;
/** How long to wait before saying the microphone hears nothing. */
const SILENCE_HINT_SECONDS = 4;

export function pushLevel(history: number[], level: number): number[] {
  return [...history.slice(-(MAX_BARS - 1)), Math.max(0, Math.min(1, level))];
}

/** 0:07, 12:05. */
export function formatRecordingTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Nothing has come in since the recording started: say so rather than show a flat line. */
export function hearsNothing(seconds: number, heardAnything: boolean): boolean {
  return !heardAnything && seconds >= SILENCE_HINT_SECONDS;
}
