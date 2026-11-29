import { useThemeColors } from '@/hooks/use-theme-colors';
import React from 'react';
import { Stack, usePathname } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function SettingsLayout() {
  const COLORS = useThemeColors();
  const insets = useSafeAreaInsets();
  // Only the hub shows the tab bar; child pages are full-screen and handle their own safe area.
  const onHub = usePathname() === '/settings';
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background, paddingBottom: onHub ? Math.max(insets.bottom, 16) + 58 : 0 }}>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      {/* The system sheet: iOS sheet (Liquid Glass on iOS 26), Material bottom sheet on Android. */}
      <Stack.Screen
        name="edit-profile"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [1],
          sheetGrabberVisible: true,
          sheetExpandsWhenScrolledToEdge: false,
          // The app's sheet colour, so the sheet follows the app's appearance rather than the system's.
          contentStyle: { backgroundColor: COLORS.sheet },
        }}
      />
    </Stack>
    </View>
  );
}
