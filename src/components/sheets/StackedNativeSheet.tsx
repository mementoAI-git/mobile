import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { router } from 'expo-router';
import { create } from 'zustand';

/**
 * A second native sheet stacked over the current one, for pickers opened from inside a native
 * sheet (the story audience picker, the media picker). The picker keeps rendering where it is;
 * its content is mirrored into the stacked route (app/native-sheet-stacked.tsx) on every render,
 * so its state and callbacks stay live.
 */
interface StackedSheetState {
  content: React.ReactNode;
  onDismissed?: () => void;
}

export const useStackedSheetStore = create<StackedSheetState>(() => ({ content: null }));

/** Matches the BottomSheetModal methods callers use through their ref. */
export interface SheetModalHandle {
  present: () => void;
  dismiss: () => void;
}

export const StackedNativeSheet = forwardRef<SheetModalHandle, {
  children: React.ReactNode;
  /** Runs as the sheet opens (pickers copy their selection into a draft here). */
  onPresent?: () => void;
  /** Runs once the sheet is gone, however it closed. */
  onDismiss?: () => void;
}>(function StackedNativeSheet({ children, onPresent, onDismiss }, ref) {
  const [open, setOpen] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const dismissed = useCallback(() => {
    setOpen(false);
    onDismissRef.current?.();
  }, []);

  useImperativeHandle(ref, () => ({
    present: () => {
      onPresent?.();
      setOpen(true);
      useStackedSheetStore.setState({ content: null, onDismissed: dismissed });
      router.push('/native-sheet-stacked');
    },
    dismiss: () => {
      if (useStackedSheetStore.getState().onDismissed === dismissed && router.canGoBack()) router.back();
    },
  }), [dismissed, onPresent]);

  // Mirror the latest content into the stacked route while it's open.
  useEffect(() => {
    if (open) useStackedSheetStore.setState({ content: children });
  });

  return null;
});
