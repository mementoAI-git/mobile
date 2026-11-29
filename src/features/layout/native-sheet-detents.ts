/**
 * Native sheet height. A native sheet fits its content (and scrolls past the screen) and
 * handles the keyboard itself, so the app sheets' snap points, which mostly made room for
 * the keyboard, don't carry over. A sheet that needs a fixed height sets `nativeDetents`.
 */
export function nativeSheetDetents(config?: {
  nativeDetents?: number[];
}): number[] | 'fitToContents' {
  return config?.nativeDetents?.length ? config.nativeDetents : 'fitToContents';
}
