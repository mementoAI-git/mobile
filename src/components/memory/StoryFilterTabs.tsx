import React, { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { GlassTabs } from '@/components/ui/GlassTabs';
import * as Haptics from '@/lib/haptics';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { minTouchTarget } from '@/constants/responsive';
import { useThemeColors } from '@/hooks/use-theme-colors';

export interface StoryFilterTab {
  key: string;
  label: string;
  count: number;
}

const SPRING = { damping: 20, stiffness: 220, mass: 0.8 } as const;
const PILL_HEIGHT = minTouchTarget(44);
const LAYOUT = LinearTransition.springify().damping(20).stiffness(220);

/**
 * The Stories filters (All / Bookmarked / Deleted). The selected highlight slides between
 * pills, the text colour fades, and pills resize smoothly as the selected one gains its count.
 */
// iOS 26 uses the SwiftUI Liquid Glass tabs (GlassTabs); other platforms keep these pills.
const USE_GLASS_TABS = Platform.OS === 'ios' && parseFloat(String(Platform.Version)) >= 26;

export function StoryFilterTabs(props: {
  tabs: StoryFilterTab[];
  active: string;
  onSelect: (key: string) => void;
}) {
  if (USE_GLASS_TABS) {
    return (
      <View style={{ flex: 1 }}>
        <GlassTabs tabs={props.tabs} selected={props.active} onSelect={props.onSelect} inset={0} accessibilityLabel="Filters" />
      </View>
    );
  }
  return <PillFilterTabs {...props} />;
}

function PillFilterTabs({ tabs, active, onSelect }: {
  tabs: StoryFilterTab[];
  active: string;
  onSelect: (key: string) => void;
}) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const ready = useSharedValue(0);

  const target = frames[active];
  useEffect(() => {
    if (!target) return;
    if (reducedMotion || !ready.value) {
      x.value = target.x;
      width.value = target.width;
      ready.value = 1;
      return;
    }
    x.value = withSpring(target.x, SPRING);
    width.value = withSpring(target.width, SPRING);
  }, [target, reducedMotion, ready, width, x]);

  const highlightStyle = useAnimatedStyle(() => ({
    opacity: ready.value,
    width: width.value,
    transform: [{ translateX: x.value }],
  }));

  const handleLayout = useCallback((key: string, event: LayoutChangeEvent) => {
    const { x: left, width: w } = event.nativeEvent.layout;
    setFrames((current) => (current[key]?.x === left && current[key]?.width === w ? current : { ...current, [key]: { x: left, width: w } }));
  }, []);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: 0, top: 0, height: PILL_HEIGHT, borderRadius: 999, backgroundColor: colors.activeFill }, highlightStyle]}
        />
        {tabs.map((tab) => (
          <FilterPill
            key={tab.key}
            tab={tab}
            active={tab.key === active}
            onSelect={onSelect}
            onLayout={handleLayout}
          />
        ))}
      </View>
    </ScrollView>
  );
}

const FilterPill = React.memo(function FilterPill({ tab, active, onSelect, onLayout }: {
  tab: StoryFilterTab;
  active: boolean;
  onSelect: (key: string) => void;
  onLayout: (key: string, event: LayoutChangeEvent) => void;
}) {
  const colors = useThemeColors();
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(active ? 1 : 0, { duration: 220 });
  }, [active, progress]);

  // The resting pill fades out as the sliding highlight arrives, and its text takes the highlight's colour.
  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.fillWeak, 'transparent']),
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [colors.textBase, colors.activeText]),
  }));

  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    onSelect(tab.key);
  }, [onSelect, tab.key]);

  return (
    <Animated.View layout={LAYOUT} onLayout={(event) => onLayout(tab.key, event)} style={[{ borderRadius: 999 }, pillStyle]}>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={active ? `${tab.label} ${tab.count}` : tab.label}
        style={{ minHeight: PILL_HEIGHT, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 }}
      >
        <Animated.Text style={[TYPE.label, textStyle]}>{tab.label}</Animated.Text>
        {/* Only the selected filter shows its count. */}
        {active ? (
          // The fade runs on a wrapper so it doesn't fight the count's own 60% opacity.
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
            <Animated.Text style={[TYPE.label, textStyle, { opacity: 0.6 }]}>{tab.count}</Animated.Text>
          </Animated.View>
        ) : null}
      </TouchableOpacity>
    </Animated.View>
  );
});
