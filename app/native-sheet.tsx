import React, { useCallback, useEffect, useMemo } from 'react';
import { ScrollView } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUiStore } from '@/store';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { SELF_MANAGED, SHEET_CONFIGS } from '@/components/sheets/SheetManager';
import { NativeSheetContext, nativeSheetPresence } from '@/components/sheets/native-sheet-context';
import { getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';
import { nativeSheetDetents } from '@/features/layout/native-sheet-detents';

/**
 * The native sheet (formSheet): the iOS sheet with Liquid Glass on iOS 26, Material's bottom
 * sheet on Android. It shows whichever app sheet is open and marked `native` in SHEET_CONFIGS,
 * with the same props, so `openSheet()` callers don't change. The whole sheet scrolls as one,
 * since a form sheet lays out a single scroll view.
 */
export default function NativeSheetScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activeSheet = useUiStore((s) => s.activeSheet);
  const sheetProps = useUiStore((s) => s.sheetProps);
  const closeSheet = useUiStore((s) => s.closeSheet);
  const config = activeSheet ? SHEET_CONFIGS[activeSheet] : undefined;
  const detents = useMemo(() => nativeSheetDetents(config), [config]);

  // Swiped down (or popped some other way): the sheet is gone, so clear it from the store.
  useEffect(() => () => {
    nativeSheetPresence.presented = false;
    const { activeSheet: open } = useUiStore.getState();
    if (open && SHEET_CONFIGS[open]?.native) useUiStore.getState().closeSheet();
  }, []);

  // Closing from inside the sheet; a follow-up (another sheet) waits for the dismissal.
  const close = useCallback((afterDismiss?: unknown) => {
    nativeSheetPresence.presented = false;
    closeSheet();
    if (router.canGoBack()) router.back();
    if (typeof afterDismiss === 'function') setTimeout(afterDismiss as () => void, 350);
  }, [closeSheet, router]);

  const noop = useCallback(() => {}, []);
  if (!config || !activeSheet) return null;
  const Content = config.component;
  const selfManaged = SELF_MANAGED.has(activeSheet);

  return (
    <NativeSheetContext.Provider value>
      <Stack.Screen options={{ sheetAllowedDetents: detents }} />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colors.sheet }}
        contentContainerStyle={{
          // Fixed-height sheets fill it, so SheetActions still sits at the bottom.
          flexGrow: 1,
          paddingTop: 12,
          paddingHorizontal: selfManaged ? 0 : config.horizontalPadding ?? 20,
          paddingBottom: getSheetActionsBottomPadding(insets.bottom),
        }}
      >
        <Content {...sheetProps} onClose={close} expandSheet={noop} collapseSheet={noop} />
      </ScrollView>
    </NativeSheetContext.Provider>
  );
}
