import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { TOOLBAR_BUTTON_HEIGHT, type ToolbarTextButtonProps } from './ToolbarTextButton.types';

/** Android, web and iOS before 26: the same 44pt capsule with the app's fills. */
export function ToolbarTextButton({
  label,
  onPress,
  variant = 'glass',
  accessibilityLabel,
  disabled = false,
  loading = false,
  dotColor,
  fallbackIcon,
  tint,
}: ToolbarTextButtonProps) {
  const colors = useThemeColors();
  const prominent = variant === 'prominent';
  const ink = prominent ? colors.textInverse : colors.textStrong;
  return (
    <TouchableOpacity
      onPress={() => {
        void (prominent
          ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
          : Haptics.selectionAsync());
        onPress();
      }}
      disabled={disabled || loading}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={{
        height: TOOLBAR_BUTTON_HEIGHT,
        paddingHorizontal: 16,
        borderRadius: TOOLBAR_BUTTON_HEIGHT / 2,
        backgroundColor: prominent ? (tint ?? colors.brand) : colors.fillWeak,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        opacity: disabled && !loading ? 0.4 : 1,
      }}
    >
      {loading ? <ActivityIndicator size="small" color={ink} /> : null}
      {dotColor && !loading ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dotColor }} /> : null}
      {fallbackIcon && !loading ? fallbackIcon : null}
      <Text style={{ ...(prominent ? TYPE.toolbarButtonStrong : TYPE.toolbarButton), color: ink }}>{label}</Text>
    </TouchableOpacity>
  );
}
