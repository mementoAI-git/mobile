import React from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { Button, Host, Image } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as a11yLabel,
  buttonStyle,
  contentShape,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  opacity,
  padding,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { GlassIconButton as FallbackGlassIconButton } from './GlassIconButton.fallback';
import { GLASS_ICON_BUTTON_SIZE, type GlassIconButtonProps } from './GlassIconButton.types';

export { GLASS_ICON_BUTTON_SIZE, type GlassIconButtonProps };

// Liquid Glass arrives in iOS 26; earlier versions keep the React Native button.
const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;

// Apple's toolbar button: 44pt glass circle, 17pt medium SF Symbol.
const GLYPH = font({ size: 17, weight: 'medium' });
const BOX = frame({ width: GLASS_ICON_BUTTON_SIZE, height: GLASS_ICON_BUTTON_SIZE });
const HIT = contentShape(shapes.circle());
// The glass rim highlight and shadow draw outside the circle; give the SwiftUI host room
// for them (ROOM) and pull it back with negative margins (BLEED) so layout stays 44pt.
const GLASS_BLEED = 8;
const ROOM = padding({ all: GLASS_BLEED });
const BLEED = { margin: -GLASS_BLEED } as const;
const SLOT = { width: GLASS_ICON_BUTTON_SIZE, height: GLASS_ICON_BUTTON_SIZE, alignItems: 'center', justifyContent: 'center' } as const;

/** A round Liquid Glass toolbar button with an SF Symbol, for screen headers on iOS 26. */
export function GlassIconButton(props: GlassIconButtonProps) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  // Untinted glass casts a heavy shadow on the light themes; draw those buttons flat.
  if (!HAS_LIQUID_GLASS) return <FallbackGlassIconButton {...props} />;
  if (scheme === 'light' && !props.tint) return <FallbackGlassIconButton {...props} flat />;
  const { symbol, onPress, accessibilityLabel, disabled = false, dimmed = false, color, tint } = props;
  // A fixed 44pt slot: the Host sizes itself after layout, and rows around it must not
  // collapse (and let the button spill out) before it does.
  return (
    <View style={SLOT}>
    <Host matchContents colorScheme={scheme} style={BLEED}>
      <Button
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        modifiers={[
          buttonStyle('plain'),
          BOX,
          HIT,
          glassEffect({ glass: { variant: 'regular', interactive: true, ...(tint ? { tint } : {}) }, shape: 'circle' }),
          a11yLabel(accessibilityLabel),
          disabledModifier(disabled),
          opacity(disabled || dimmed ? 0.4 : 1),
          ROOM,
        ]}
      >
        <Image systemName={symbol} modifiers={[GLYPH, foregroundStyle(color ?? colors.textStrong)]} />
      </Button>
    </Host>
    </View>
  );
}
