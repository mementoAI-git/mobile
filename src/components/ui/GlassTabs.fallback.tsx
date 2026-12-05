import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from '@/lib/haptics';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { MOTION } from '@/constants/motion';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { GLASS_TAB_HEIGHT, type GlassTabsProps } from './GlassTabs.types';

type Frame = { x: number; width: number };

/**
 * Android, web and iOS before 26: outlined pills with a filled highlight that slides to
 * the selected one (transitions.dev "Tabs sliding": 250ms, ease-smooth-out).
 */
export function GlassTabs<K extends string>({ tabs, selected, onSelect, inset = 16, accessibilityLabel }: GlassTabsProps<K>) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const scrollRef = useRef<ScrollView>(null);
  const [frames, setFrames] = useState<Partial<Record<K, Frame>>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const placed = useRef(false);

  const frame = frames[selected];
  useEffect(() => {
    if (!frame) return;
    // The first position is set without animating, so the pill doesn't grow in from 0.
    const duration = !placed.current || reducedMotion ? 0 : MOTION.durationFast;
    placed.current = true;
    x.value = withTiming(frame.x, { duration, easing: MOTION.easeSmoothOut });
    width.value = withTiming(frame.width, { duration, easing: MOTION.easeSmoothOut });
    // Keep the selected tab in view.
    scrollRef.current?.scrollTo({ x: Math.max(0, frame.x - inset * 2), animated: !reducedMotion });
  }, [frame, inset, reducedMotion, width, x]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: width.value }));

  const measure = useCallback((key: K) => (event: LayoutChangeEvent) => {
    const { x: left, width: w } = event.nativeEvent.layout;
    setFrames((current) => (current[key]?.x === left && current[key]?.width === w ? current : { ...current, [key]: { x: left, width: w } }));
  }, []);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -inset }}
      contentContainerStyle={{ paddingHorizontal: inset }}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', left: 0, top: 0, height: GLASS_TAB_HEIGHT, borderRadius: 999, backgroundColor: colors.activeFill, opacity: frame ? 1 : 0 },
            pillStyle,
          ]}
        />
        {tabs.map((tab) => {
          const active = tab.key === selected;
          return (
            <TouchableOpacity
              key={tab.key}
              onLayout={measure(tab.key)}
              onPress={() => {
                void Haptics.selectionAsync();
                onSelect(tab.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                height: GLASS_TAB_HEIGHT,
                paddingHorizontal: 18,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: active ? 'transparent' : colors.strokeWeak,
              }}
            >
              <Text style={[TYPE.label, { color: active ? colors.activeText : colors.textBase }]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}
