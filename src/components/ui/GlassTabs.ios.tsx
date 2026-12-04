import React, { useId } from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { Button, GlassEffectContainer, HStack, Host, Namespace, ScrollView, Text } from '@expo/ui/swift-ui';
import { useReducedMotion } from 'react-native-reanimated';
import {
  Animation,
  animation,
  accessibilityAddTraits,
  accessibilityLabel as a11yLabel,
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  glassEffectId,
  opacity,
  padding,
  scrollClipDisabled,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { GlassTabs as FallbackGlassTabs } from './GlassTabs.fallback';
import { GLASS_TAB_HEIGHT, type GlassTabsProps } from './GlassTabs.types';

export { GLASS_TAB_HEIGHT };

const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;
// The glass rim light and shadow draw just outside each capsule.
const GLASS_BLEED = 8;

/**
 * iOS 26: a scrolling row of Liquid Glass capsules; the selected one is tinted with the
 * app's active fill. Scrolls edge to edge, starting at the page gutter.
 *
 * Tabs sliding (transitions.dev): the selected glass carries one shared id, so when the
 * selection changes SwiftUI morphs it from the old tab to the new one (250ms).
 */
export function GlassTabs<K extends string>(props: GlassTabsProps<K>) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const namespace = useId();
  const reducedMotion = useReducedMotion();
  if (!HAS_LIQUID_GLASS) return <FallbackGlassTabs {...props} />;
  const { tabs, selected, onSelect, inset = 16, accessibilityLabel } = props;
  const selectedIndex = Math.max(0, tabs.findIndex((tab) => tab.key === selected));
  const slide = animation(Animation.smooth({ duration: reducedMotion ? 0 : 0.25 }), selectedIndex);
  return (
    // The wrapper reaches the screen edges (past the page gutter) so the row scrolls edge to edge;
    // the first and last tab still line up with the gutter through the inner padding.
    <View style={{ marginHorizontal: -inset, marginVertical: -GLASS_BLEED }}>
    <Host colorScheme={scheme} style={{ width: '100%', height: GLASS_TAB_HEIGHT + GLASS_BLEED * 2 }}>
      <ScrollView axes="horizontal" showsIndicators={false} modifiers={[scrollClipDisabled()]}>
        <Namespace id={namespace}>
        <GlassEffectContainer spacing={8}>
          <HStack spacing={8} modifiers={[padding({ horizontal: inset, vertical: GLASS_BLEED }), slide, ...(accessibilityLabel ? [a11yLabel(accessibilityLabel)] : [])]}>
            {tabs.map((tab) => {
              const active = tab.key === selected;
              return (
                <Button
                  key={tab.key}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onSelect(tab.key);
                  }}
                  modifiers={[
                    buttonStyle('plain'),
                    padding({ horizontal: 18 }),
                    frame({ height: GLASS_TAB_HEIGHT }),
                    contentShape(shapes.capsule()),
                    glassEffect({
                      glass: { variant: 'regular', interactive: true, ...(active ? { tint: colors.activeFill } : {}) },
                      shape: 'capsule',
                    }),
                    // The selected glass keeps one id, so it travels to the new tab.
                    glassEffectId(active ? 'selected' : tab.key, namespace),
                    a11yLabel(active && tab.count !== undefined ? `${tab.label} ${tab.count}` : tab.label),
                    ...(active ? [accessibilityAddTraits(['isSelected'])] : []),
                  ]}
                >
                  <HStack spacing={6}>
                    <Text modifiers={[font({ size: 15, weight: active ? 'semibold' : 'medium', design: 'rounded' }), foregroundStyle(active ? colors.activeText : colors.textBase)]}>
                      {tab.label}
                    </Text>
                    {/* Only the selected tab shows its count, dimmed. */}
                    {active && tab.count !== undefined ? (
                      <Text modifiers={[font({ size: 15, weight: 'medium', design: 'rounded' }), foregroundStyle(colors.activeText), opacity(0.6)]}>
                        {String(tab.count)}
                      </Text>
                    ) : null}
                  </HStack>
                </Button>
              );
            })}
          </HStack>
        </GlassEffectContainer>
        </Namespace>
      </ScrollView>
    </Host>
    </View>
  );
}
