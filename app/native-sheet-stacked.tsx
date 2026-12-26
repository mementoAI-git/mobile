import React, { useEffect } from 'react';
import { ScrollView, Platform } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { NativeSheetContext } from '@/components/sheets/native-sheet-context';
import { releaseStackedLevel, useStackedSheetStore } from '@/components/sheets/StackedNativeSheet';
import { getNativeSheetBottomPadding } from '@/features/layout/sheet-safe-area';
import { ToastViewport } from '@/components/ui/Toast';

/** A native sheet stacked over the screen or another sheet; shows what StackedNativeSheet mirrors into its level. */
export default function StackedNativeSheetScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ level?: string; detents?: string }>();
  const level = Number(params.level ?? 1);
  const detents = parseDetents(params.detents);
  const content = useStackedSheetStore((s) => s.slots[level]?.content ?? null);

  // However it closes (button, swipe), tell the owner and clear the level.
  useEffect(() => () => releaseStackedLevel(level), [level]);

  return (
    <NativeSheetContext.Provider value>
      <Stack.Screen options={{ sheetAllowedDetents: detents }} />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colors.sheet }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: 12, paddingBottom: getNativeSheetBottomPadding(insets.bottom, Platform.OS) }}
      >
        {content}
      </ScrollView>
      {/* A formSheet is its own native window: toasts raised from the sheet
          (an invite refused, a wrong code) must show here, not behind it. */}
      <ToastViewport />
    </NativeSheetContext.Provider>
  );
}

function parseDetents(raw?: string): number[] | 'fitToContents' {
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (value === 'fitToContents') return value;
    if (Array.isArray(value) && value.every((v) => typeof v === 'number')) return value;
  } catch {
    // Fall through to the default.
  }
  return [0.92];
}
