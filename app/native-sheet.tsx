import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Platform, useWindowDimensions } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUiStore } from '@/store';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { SELF_MANAGED, SHEET_CONFIGS } from '@/components/sheets/SheetManager';
import { NativeSheetContext, nativeSheetPresence, nextNativeSheetRouteId } from '@/components/sheets/native-sheet-context';
import { getNativeSheetBottomPadding } from '@/features/layout/sheet-safe-area';
import { nativeSheetDetents, nativeSheetMinHeight } from '@/features/layout/native-sheet-detents';
import { ToastViewport } from '@/components/ui/Toast';

/**
 * The native sheet (formSheet): the iOS sheet with Liquid Glass on iOS 26, Material's bottom
 * sheet on Android. It shows whichever app sheet is open and marked `native` in SHEET_CONFIGS,
 * with the same props, so `openSheet()` callers don't change. The whole sheet scrolls as one,
 * since a form sheet lays out a single scroll view.
 */
export default function NativeSheetScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const activeSheet = useUiStore((s) => s.activeSheet);
  const sheetProps = useUiStore((s) => s.sheetProps);
  const closeSheet = useUiStore((s) => s.closeSheet);

  // This route owns the open native sheet from mount until it closes.
  const [routeId] = useState(nextNativeSheetRouteId);
  const closingRef = useRef(false);
  useEffect(() => {
    nativeSheetPresence.owner = routeId;
    nativeSheetPresence.presented = true;
  }, [routeId]);

  // What this sheet shows. It follows the store while open (one sheet can open another in
  // place), but freezes once closing, so a sheet opened during the dismissal never appears
  // in this one too.
  const [shown, setShown] = useState({ name: activeSheet, props: sheetProps });
  useEffect(() => {
    if (closingRef.current || !activeSheet || !SHEET_CONFIGS[activeSheet]?.native) return;
    setShown({ name: activeSheet, props: sheetProps });
  }, [activeSheet, sheetProps]);

  const config = shown.name ? SHEET_CONFIGS[shown.name] : undefined;
  const detents = useMemo(() => nativeSheetDetents(config), [config]);
  const minHeight = nativeSheetMinHeight(config, windowHeight);

  // Swiped down (or popped some other way): if this route still owns the sheet, clear it.
  useEffect(() => () => {
    if (nativeSheetPresence.owner !== routeId) return;
    nativeSheetPresence.owner = null;
    nativeSheetPresence.presented = false;
    const { activeSheet: open } = useUiStore.getState();
    if (open && SHEET_CONFIGS[open]?.native) useUiStore.getState().closeSheet();
  }, [routeId]);

  // Closing from inside the sheet; a follow-up (another sheet) waits for the dismissal.
  const close = useCallback((afterDismiss?: unknown) => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (nativeSheetPresence.owner === routeId) {
      nativeSheetPresence.owner = null;
      nativeSheetPresence.presented = false;
    }
    closeSheet();
    if (router.canGoBack()) router.back();
    if (typeof afterDismiss === 'function') setTimeout(afterDismiss as () => void, 350);
  }, [closeSheet, routeId, router]);

  const noop = useCallback(() => {}, []);
  if (!config || !shown.name) return null;
  const Content = config.component;
  const selfManaged = SELF_MANAGED.has(shown.name);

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
          // Content-fitted sheets are at least min(524pt, 92%) tall, like the app sheets.
          minHeight,
          paddingTop: 12,
          paddingHorizontal: selfManaged ? 0 : config.horizontalPadding ?? 20,
          paddingBottom: getNativeSheetBottomPadding(insets.bottom, Platform.OS),
        }}
      >
        <Content {...shown.props} onClose={close} expandSheet={noop} collapseSheet={noop} />
      </ScrollView>
      {/* A formSheet is its own native window: toasts raised from the sheet
          (an invite refused, a wrong code) must show here, not behind it. */}
      <ToastViewport />
    </NativeSheetContext.Provider>
  );
}
