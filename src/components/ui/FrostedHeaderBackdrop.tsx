import React, { useCallback, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { BlurView } from 'expo-blur';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';

/**
 * Frosted fade behind a floating screen header: the chat composer backdrop, flipped.
 * Solid under the status bar, then fading progressively across the header to nothing
 * `fade` points below it. Place it as the first child of the header. `blur` frosts what
 * scrolls beneath on every appearance (iOS), not only the sky themes: the chat header.
 */
export function FrostedHeaderBackdrop({ fade = 36, opacity = 0.98, blur = false }: { fade?: number; opacity?: number; blur?: boolean }) {
  const colors = useThemeColors();
  const dark = useResolvedAppearance() === 'dark';
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height), []);
  const solidUntil = height > 0 ? Math.min(1, insets.top / height) : 0;
  return (
    <MaskedView
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      style={[StyleSheet.absoluteFill, { top: -insets.top, bottom: -fade, opacity }]}
      maskElement={(
        <LinearGradient
          colors={[colors.textInverse, colors.textInverse, 'transparent']}
          locations={[0, solidUntil, 1]}
          style={{ flex: 1 }}
        />
      )}
    >
      {/* The page colour, so the fade blends into the screen. Sky themes have a transparent
          page, so they frost the sky with a blur under their translucent fade instead.
          The blur stays mounted at 0 elsewhere: a native mask keeps drawing children that are
          added or removed later, so switching theme left a grey band and could crash. */}
      {Platform.OS === 'ios' && <BlurView tint={dark ? 'dark' : 'light'} intensity={blur ? 60 : colors.background === 'transparent' ? 90 : 0} style={StyleSheet.absoluteFill} />}
      {/* Over a blur the page colour is thinned, so the frost shows through it. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.pageFade, opacity: blur && Platform.OS === 'ios' ? 0.72 : 1 }]} />
    </MaskedView>
  );
}

/** Frosts whatever scrolls under a round header button, so its icon stays legible. Clip it with the button's radius. */
export function HeaderButtonBlur({ dark }: { dark: boolean }) {
  if (Platform.OS !== 'ios') return null;
  return <BlurView pointerEvents="none" tint={dark ? 'dark' : 'light'} intensity={40} style={StyleSheet.absoluteFill} />;
}
