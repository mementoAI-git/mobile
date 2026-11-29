import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';

export const HAS_GLASS_SURFACE = Platform.OS === 'ios' && (() => {
  try { return isLiquidGlassAvailable(); } catch { return false; }
})();

/**
 * A card on Liquid Glass (iOS 26): clear glass that follows the app's appearance, with a
 * hairline strokeWeak rim so it reads as glass on flat pages. Elsewhere it is the given
 * fill (fillWeak by default). Children lay out inside it as in a View.
 */
export function GlassSurface({
  radius,
  fallbackColor,
  style,
  children,
}: {
  radius: number;
  fallbackColor?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  if (!HAS_GLASS_SURFACE) {
    return <View style={[{ borderRadius: radius, backgroundColor: fallbackColor ?? colors.fillWeak }, style]}>{children}</View>;
  }
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: colors.strokeWeak }, style]}>
      <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme={scheme} style={[StyleSheet.absoluteFill, { borderRadius: radius }]} />
      {children}
    </View>
  );
}
