import { sheetMinHeight } from './sheet-presentation';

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

/**
 * The shortest a content-fitted native sheet gets: the app sheets' `min(524pt, 92%)`, so a
 * sheet with little in it doesn't open as a sliver. Short confirmations (`compact`) and
 * fixed-height sheets keep their own height.
 */
export function nativeSheetMinHeight(
  config: { nativeDetents?: number[]; compact?: boolean } | undefined,
  windowHeight: number,
): number | undefined {
  if (!config || config.compact || config.nativeDetents?.length) return undefined;
  return sheetMinHeight(windowHeight);
}
