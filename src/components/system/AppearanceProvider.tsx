import React, { useEffect, useMemo } from 'react';
import { Appearance, View } from 'react-native';
import { vars } from 'nativewind';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, DarkTheme, DefaultTheme } from 'expo-router';
import { useThemeColors, useResolvedAppearance } from '@/hooks/use-theme-colors';
import { useAppearanceStore } from '@/store/appearance.store';
import { DeepSkyBackdrop } from './DeepSkyBackdrop';
import { APPEARANCE_VARIABLES } from '@/constants/appearance';
import { nativeColorScheme, skyAppearance } from '@/features/appearance/appearance';

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const colors = useThemeColors();
  const sky = useAppearanceStore((s) => skyAppearance(s.preference));
  const scheme = useResolvedAppearance();
  const native = useAppearanceStore((s) => nativeColorScheme(s.preference));
  useEffect(() => { void useAppearanceStore.getState().hydrate(); }, []);
  // Native menus, alerts and share sheets follow this rather than the app's colours.
  useEffect(() => { Appearance.setColorScheme(native); }, [native]);
  const variables = useMemo(() => vars(Object.fromEntries(
    Object.entries(APPEARANCE_VARIABLES).map(([key, token]) => [key, colors[token]]),
  )), [colors]);
  const navigationTheme = useMemo(() => ({
    ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(scheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background, card: colors.card, text: colors.textStrong,
      primary: colors.brand, border: colors.strokeWeak, notification: colors.brand,
    },
  }), [colors, scheme]);
  return (
    <ThemeProvider value={navigationTheme}>
      <View style={[{ flex: 1, backgroundColor: colors.canvas }, variables]}>
        {sky && <DeepSkyBackdrop sky={sky} />}
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {children}
      </View>
    </ThemeProvider>
  );
}
