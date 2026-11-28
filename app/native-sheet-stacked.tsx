import React, { useEffect } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { NativeSheetContext } from '@/components/sheets/native-sheet-context';
import { useStackedSheetStore } from '@/components/sheets/StackedNativeSheet';
import { getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';

/** A native sheet stacked over another native sheet; shows what StackedNativeSheet mirrors into it. */
export default function StackedNativeSheetScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const content = useStackedSheetStore((s) => s.content);

  // However it closes (button, swipe), tell the picker and clear the mirror.
  useEffect(() => () => {
    const { onDismissed } = useStackedSheetStore.getState();
    useStackedSheetStore.setState({ content: null, onDismissed: undefined });
    onDismissed?.();
  }, []);

  return (
    <NativeSheetContext.Provider value>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colors.sheet }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: 12, paddingBottom: getSheetActionsBottomPadding(insets.bottom) }}
      >
        {content}
      </ScrollView>
    </NativeSheetContext.Provider>
  );
}
