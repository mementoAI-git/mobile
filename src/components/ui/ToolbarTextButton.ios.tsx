import React from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { Button, Circle, HStack, Host, Image, ProgressView, Text } from '@expo/ui/swift-ui';
import {
  accessibilityLabel as a11yLabel,
  background,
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
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { ToolbarTextButton as FallbackToolbarTextButton } from './ToolbarTextButton.fallback';
import { TOOLBAR_BUTTON_HEIGHT, type ToolbarTextButtonProps } from './ToolbarTextButton.types';

export { TOOLBAR_BUTTON_HEIGHT, type ToolbarTextButtonProps };

const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;
// Room for the glass rim light and shadow, which draw just outside the capsule.
const GLASS_BLEED = 8;
const SLOT = { minHeight: TOOLBAR_BUTTON_HEIGHT, justifyContent: 'center' } as const;
// BRAND_BUTTON_GRADIENT in SwiftUI: white at 34% across the top, clear by the bottom.
const PROMINENT_HIGHLIGHT = {
  type: 'linearGradient' as const,
  colors: ['#FFFFFF57', '#FFFFFF00'],
  startPoint: { x: 0.5, y: 0 },
  endPoint: { x: 0.5, y: 1 },
};

/**
 * iOS 26: a Liquid Glass toolbar text button, 44pt tall with 17pt text (semibold and
 * brand-tinted for the prominent action), like the text buttons in Mail's compose bar.
 */
export function ToolbarTextButton(props: ToolbarTextButtonProps) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  if (!HAS_LIQUID_GLASS) return <FallbackToolbarTextButton {...props} />;
  const {
    label,
    onPress,
    variant = 'glass',
    accessibilityLabel,
    disabled = false,
    loading = false,
    dotColor,
    symbol,
    symbolColor,
  } = props;
  const prominent = variant === 'prominent';
  const tintColor = props.tint;
  const ink = prominent ? colors.textInverse : colors.textStrong;
  const blocked = disabled || loading;
  // The Host sizes itself after layout; the 44pt slot keeps rows and cards from collapsing
  // (and the button from spilling out of them) until it does.
  return (
    <View style={SLOT}>
    <Host matchContents colorScheme={scheme} style={{ margin: -GLASS_BLEED }}>
      <Button
        onPress={() => {
          void (prominent
            ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
            : Haptics.selectionAsync());
          onPress();
        }}
        modifiers={[
          buttonStyle('plain'),
          padding({ horizontal: 16 }),
          frame({ height: TOOLBAR_BUTTON_HEIGHT }),
          contentShape(shapes.capsule()),
          // The brand button's soft top highlight (web's gradient), drawn over the tinted glass.
          ...(prominent ? [background(PROMINENT_HIGHLIGHT, shapes.capsule())] : []),
          glassEffect({
            glass: { variant: 'regular', interactive: true, ...(prominent ? { tint: tintColor ?? colors.brand } : {}) },
            shape: 'capsule',
          }),
          a11yLabel(accessibilityLabel ?? label),
          disabledModifier(blocked),
          opacity(disabled && !loading ? 0.4 : 1),
          padding({ all: GLASS_BLEED }),
        ]}
      >
        <HStack spacing={6}>
          {loading ? <ProgressView modifiers={[tint(ink)]} /> : null}
          {dotColor && !loading ? (
            <Circle modifiers={[frame({ width: 6, height: 6 }), foregroundStyle(dotColor)]} />
          ) : null}
          {symbol && !loading ? (
            <Image systemName={symbol} modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(symbolColor ?? ink)]} />
          ) : null}
          <Text modifiers={[font({ size: 17, weight: prominent ? 'semibold' : 'regular', design: 'rounded' }), foregroundStyle(ink)]}>
            {label}
          </Text>
        </HStack>
      </Button>
    </Host>
    </View>
  );
}
