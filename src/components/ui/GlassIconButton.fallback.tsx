import React from 'react';
import { StyleSheet } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { HeaderButtonBlur } from '@/components/ui/FrostedHeaderBackdrop';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { GLASS_ICON_BUTTON_SIZE, type GlassIconButtonProps } from './GlassIconButton.types';

/** Android, web and iOS before 26: the app's round blurred header button at the toolbar size. */
/** `flat`: iOS 26 on the light themes — a solid circle with a hairline edge and no shadow. */
export function GlassIconButton({ fallbackIcon, onPress, accessibilityLabel, disabled, dimmed, tint, flat = false }: GlassIconButtonProps & { flat?: boolean }) {
  const colors = useThemeColors();
  const dark = useResolvedAppearance() !== 'light';
  return (
    <TouchableOpacity
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      activeOpacity={0.7}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[
        styles.button,
        { backgroundColor: tint ?? (flat ? colors.popover : colors.fillWeak), opacity: disabled || dimmed ? 0.4 : 1 },
        flat && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.strokeWeak },
      ]}
    >
      {tint || flat ? null : <HeaderButtonBlur dark={dark} />}
      {fallbackIcon}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: GLASS_ICON_BUTTON_SIZE,
    height: GLASS_ICON_BUTTON_SIZE,
    borderRadius: GLASS_ICON_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
});
