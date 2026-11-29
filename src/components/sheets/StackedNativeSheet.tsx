import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { router } from 'expo-router';
import { create } from 'zustand';

/**
 * A native sheet stacked over whatever is on screen: pickers opened from inside a native sheet
 * (the story audience picker, the media picker) and the editor's own sheets (publish, drafts).
 * The sheet's owner keeps rendering where it is; its content is mirrored into the stacked route
 * (app/native-sheet-stacked.tsx) on every render, so state and callbacks stay live. Sheets can
 * stack on stacked sheets (publish → audience): each gets its own level.
 */
interface StackedSlot {
  content: React.ReactNode;
  onDismissed?: () => void;
}

interface StackedSheetState {
  slots: Record<number, StackedSlot>;
}

export const useStackedSheetStore = create<StackedSheetState>(() => ({ slots: {} }));

function setSlot(level: number, slot: Partial<StackedSlot> | null) {
  useStackedSheetStore.setState((state) => {
    const slots = { ...state.slots };
    if (slot) slots[level] = { ...slots[level], ...slot } as StackedSlot;
    else delete slots[level];
    return { slots };
  });
}

/** Clears a level once its route is gone and tells the owner. */
export function releaseStackedLevel(level: number) {
  const slot = useStackedSheetStore.getState().slots[level];
  setSlot(level, null);
  slot?.onDismissed?.();
}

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
  /** Sheet heights as fractions of the screen, or fit the content. Defaults to 92%. */
  detents?: number[] | 'fitToContents';
}>(function StackedNativeSheet({ children, onPresent, onDismiss, detents = [0.92] }, ref) {
  const [level, setLevel] = useState<number | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const dismissed = useCallback(() => {
    setLevel(null);
    onDismissRef.current?.();
  }, []);

  useImperativeHandle(ref, () => ({
    present: () => {
      if (level !== null) return;
      onPresent?.();
      const next = Object.keys(useStackedSheetStore.getState().slots).length + 1;
      setLevel(next);
      setSlot(next, { content: null, onDismissed: dismissed });
      router.push({ pathname: '/native-sheet-stacked', params: { level: String(next), detents: JSON.stringify(detents) } });
    },
    dismiss: () => {
      if (level === null) return;
      if (useStackedSheetStore.getState().slots[level]?.onDismissed === dismissed && router.canGoBack()) router.back();
    },
  }), [detents, dismissed, level, onPresent]);

  // Mirror the latest content into this sheet's level while it's open.
  useEffect(() => {
    if (level !== null) setSlot(level, { content: children });
  });

  return null;
});
