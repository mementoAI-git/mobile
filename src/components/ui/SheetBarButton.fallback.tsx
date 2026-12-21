import React from 'react';
import { ActivityIndicator } from 'react-native';
import * as Haptics from '@/lib/haptics';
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

/**
 * The sheet's close and Done buttons: the app's round Button at the iOS toolbar size, so on
 * iOS 26 they get the same Liquid Glass as every other button (clear glass with a hairline rim
 * for close, brand glass with the gradient highlight for Done). SwiftUI's own sheet buttons
 * drew flat discs on the opaque sheet, with nothing behind them to refract.
 */
export function SheetCloseButton({ onPress, accessibilityLabel = 'Close', disabled }: SheetBarButtonProps) {
  const colors = useThemeColors();
  return (
    <Button
      iconOnly
      variant="outline"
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

export function SheetDoneButton({ onPress, accessibilityLabel = 'Done', disabled, loading, tone = 'brand' }: SheetBarButtonProps) {
  const colors = useThemeColors();
  const ink = tone === 'neutral' ? colors.activeText : colors.textInverse;
  return (
    <Button
      iconOnly
      variant={tone === 'neutral' ? 'active' : 'primary'}
      rounded="full"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled || loading}
      style={ROUND}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
    >
      {loading ? <ActivityIndicator color={ink} /> : <Check size={20} color={ink} strokeWidth={2.4} />}
    </Button>
  );
}
