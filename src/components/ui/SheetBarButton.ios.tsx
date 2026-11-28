import React from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Host, Image, ProgressView } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as a11yLabel,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  padding,
  contentShape,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  opacity,
  shapes,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import {
  SheetCloseButton as FallbackCloseButton,
  SheetDoneButton as FallbackDoneButton,
} from './SheetBarButton.fallback';
import { SHEET_BAR_BUTTON_SIZE, type SheetBarButtonProps } from './SheetBarButton.types';

export { SHEET_BAR_BUTTON_SIZE, type SheetBarButtonProps };

// Liquid Glass and Button(role: .close) arrive in iOS 26; earlier versions keep the round app button.
const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;

// Apple's sheet toolbar button: 44pt glass circle, 17pt semibold SF Symbol.
const GLYPH = font({ size: 17, weight: 'semibold' });
const BOX = frame({ width: SHEET_BAR_BUTTON_SIZE, height: SHEET_BAR_BUTTON_SIZE });
const HIT = contentShape(shapes.circle());
// The glass rim highlight and shadow draw outside the circle; give the SwiftUI host room
// for them (ROOM) and pull it back with negative margins (BLEED) so layout stays 44pt.
const GLASS_BLEED = 8;
const ROOM = padding({ all: GLASS_BLEED });
const BLEED = { margin: -GLASS_BLEED } as const;

function useScheme() {
  // Follow the app's appearance, not the system's.
  return useResolvedAppearance() === 'light' ? 'light' : 'dark';
}

/** The iOS 26 sheet close button (xmark on glass), as SwiftUI's Button(role: .close) draws it. */
export function SheetCloseButton(props: SheetBarButtonProps) {
  const colors = useThemeColors();
  const scheme = useScheme();
  if (!HAS_LIQUID_GLASS) return <FallbackCloseButton {...props} />;
  const { onPress, accessibilityLabel = 'Close', disabled = false } = props;
  return (
    <Host matchContents colorScheme={scheme} style={BLEED}>
      <Button
        role="close"
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        modifiers={[
          buttonStyle('glass'),
          buttonBorderShape('circle'),
          controlSize('large'),
          a11yLabel(accessibilityLabel),
          disabledModifier(disabled),
          ROOM,
        ]}
      >
        <Image systemName="xmark" modifiers={[GLYPH, foregroundStyle(colors.textStrong)]} />
      </Button>
    </Host>
  );
}

/** The iOS 26 sheet confirm button (checkmark on prominent glass, brand tint). */
export function SheetDoneButton(props: SheetBarButtonProps) {
  const colors = useThemeColors();
  const scheme = useScheme();
  if (!HAS_LIQUID_GLASS) return <FallbackDoneButton {...props} />;
  const { onPress, accessibilityLabel = 'Done', disabled = false, loading = false } = props;
  const blocked = disabled || loading;
  return (
    <Host matchContents colorScheme={scheme}>
      <Button
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onPress();
        }}
        modifiers={[
          buttonStyle('plain'),
          BOX,
          HIT,
          glassEffect({ glass: { variant: 'regular', interactive: true, tint: colors.brand }, shape: 'circle' }),
          a11yLabel(accessibilityLabel),
          disabledModifier(blocked),
          opacity(disabled && !loading ? 0.4 : 1),
        ]}
      >
        {loading ? (
          <ProgressView modifiers={[tint(colors.textInverse)]} />
        ) : (
          <Image systemName="checkmark" modifiers={[GLYPH, foregroundStyle(colors.textInverse)]} />
        )}
      </Button>
    </Host>
  );
}
