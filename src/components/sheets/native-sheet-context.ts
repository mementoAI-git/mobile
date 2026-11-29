import { createContext, useContext } from 'react';

/**
 * True inside the native sheet route (app/native-sheet.tsx). Shared sheet parts read it to
 * swap their @gorhom/bottom-sheet pieces for plain React Native ones there.
 */
export const NativeSheetContext = createContext(false);

export function useInNativeSheet() {
  return useContext(NativeSheetContext);
}

/**
 * Whether a native sheet route is on screen (SheetManager pushes one when this is false), and
 * which route instance owns it. A closing sheet gives up ownership straight away, so a sheet
 * opened right after it pushes its own route, and the old route's late cleanup can't touch it.
 */
export const nativeSheetPresence: { presented: boolean; owner: number | null } = { presented: false, owner: null };

let nextRouteId = 1;
export function nextNativeSheetRouteId() {
  return nextRouteId++;
}
