import { createContext, useContext } from 'react';

/**
 * True inside the native sheet route (app/native-sheet.tsx). Shared sheet parts read it to
 * swap their @gorhom/bottom-sheet pieces for plain React Native ones there.
 */
export const NativeSheetContext = createContext(false);

export function useInNativeSheet() {
  return useContext(NativeSheetContext);
}

/** Whether the native sheet route is on screen, shared by SheetManager and the route. */
export const nativeSheetPresence = { presented: false };
