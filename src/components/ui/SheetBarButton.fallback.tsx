import React from 'react';
import { ActivityIndicator } from 'react-native';
import * as Haptics from 'expo-haptics';
import Check from 'lucide-react-native/icons/check';
import X from 'lucide-react-native/icons/x';
import { Button } from '@/components/ui/Button';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { SHEET_BAR_BUTTON_SIZE, type SheetBarButtonProps } from './SheetBarButton.types';

const ROUND = {
  width: SHEET_BAR_BUTTON_SIZE,
  height: SHEET_BAR_BUTTON_SIZE,
  minHeight: SHEET_BAR_BUTTON_SIZE,
  borderRadius: SHEET_BAR_BUTTON_SIZE / 2,
  paddingHorizontal: 0,
  paddingVertical: 0,
  flexShrink: 0,
} as const;

/** Android, web and iOS before 26: the app's round buttons at the iOS toolbar size. */
export function SheetCloseButton({ onPress, accessibilityLabel = 'Close', disabled }: SheetBarButtonProps) {
  const colors = useThemeColors();
  return (
    <Button
      iconOnly
      variant="secondary"
      rounded="full"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      style={ROUND}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
    >
      <X size={20} color={colors.textStrong} strokeWidth={2.2} />
    </Button>
  );
}

export function SheetDoneButton({ onPress, accessibilityLabel = 'Done', disabled, loading }: SheetBarButtonProps) {
  const colors = useThemeColors();
  return (
    <Button
      iconOnly
      rounded="full"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled || loading}
      style={ROUND}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      {loading ? <ActivityIndicator color={colors.textInverse} /> : <Check size={20} color={colors.textInverse} strokeWidth={2.4} />}
    </Button>
  );
}
