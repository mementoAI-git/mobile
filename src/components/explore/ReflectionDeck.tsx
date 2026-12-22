import React, { useCallback, useEffect, useMemo, useState, type ReactNode, type RefObject } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { nextDeckIndex } from '@/features/prompts/reflection-deck';

/** `next` moves to the following reflection, back to the first after the last. */
export type ReflectionDeckControls = { next: () => void };
export type ReflectionDeckItem = {
  key: string;
  label: string;
  content: ReactNode | ((controls: ReflectionDeckControls) => ReactNode);
};

/** Movement before the card decides between a sideways swipe and letting the page scroll. */
const DECIDE_DISTANCE = 10;
const SETTLE = { duration: 420, easing: Easing.out(Easing.cubic) };

const Slide = React.memo(function Slide({ index, active, position, width, children }: {
  index: number;
  active: boolean;
  position: SharedValue<number>;
  width: SharedValue<number>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const distance = index - position.value;
    return {
      opacity: interpolate(Math.abs(distance), [0, 1], [1, 0], 'clamp'),
      transform: [{ translateX: distance * width.value }],
    };
  });
  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, style]}
    >
      {children}
    </Animated.View>
  );
});

const Dot = React.memo(function Dot({ index, count, position, onPress, color }: {
  index: number;
  count: number;
  position: SharedValue<number>;
  onPress: (index: number) => void;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const near = interpolate(Math.abs(index - position.value), [0, 1], [1, 0], 'clamp');
    return { width: 6 + near * 12, opacity: 0.3 + near * 0.7 };
  });
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`Show reflection ${index + 1} of ${count}`}
      voiceLabel={false}
      hitSlop={{ top: 10, bottom: 10, left: 2, right: 2 }}
      onPress={() => onPress(index)}
      className="h-6 justify-center px-1"
    >
      <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: color }, style]} />
    </TouchableOpacity>
  );
});

/**
 * One fixed card whose content changes: swipe left for the next reflection,
 * right for the previous one. Dots below show where you are and jump on tap.
 * Up and down swipes on the card scroll the page,
 * which needs the page's scroll view to `waitFor` this card's `gestureRef`.
 */
export function ReflectionDeck({ items, height, gestureRef, onActiveChange, cardClassName, placeholder, background }: {
  items: ReflectionDeckItem[];
  /** Drawn behind the reflections and stays put while they change, e.g. a gradient fill. */
  background?: ReactNode;
  /** Shown inside the card while there are no reflections yet; the card stays mounted for the page's `waitFor`. */
  placeholder?: ReactNode;
  height: number;
  gestureRef?: RefObject<GestureType | undefined>;
  onActiveChange?: (index: number) => void;
  cardClassName?: string;
}) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const count = items.length;
  const [active, setActive] = useState(0);
  const position = useSharedValue(0);
  const width = useSharedValue(1);
  const start = useSharedValue({ x: 0, y: 0, from: 0 });
  const total = useSharedValue(count);
  const settle = reducedMotion ? { duration: 0 } : SETTLE;

  useEffect(() => { total.value = count; }, [count, total]);

  const report = useCallback((index: number) => {
    setActive(index);
    onActiveChange?.(index);
  }, [onActiveChange]);

  // A shuffle brings a new set: start again from the first.
  const itemKeys = items.map((item) => item.key).join('|');
  useEffect(() => {
    position.value = 0;
    report(0);
  }, [itemKeys, position, report]);

  const goTo = useCallback((index: number) => {
    position.value = withTiming(index, settle);
    report(index);
  }, [position, report, settle]);

  const next = useCallback(() => {
    if (count < 2) return;
    goTo((active + 1) % count);
  }, [active, count, goTo]);
  const controls = useMemo(() => ({ next }), [next]);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    width.value = Math.max(1, event.nativeEvent.layout.width);
  }, [width]);

  const pan = useMemo(() => {
    const gesture = Gesture.Pan()
      .manualActivation(true)
      .enabled(count > 1)
      .onTouchesDown((event) => {
        const touch = event.allTouches[0];
        if (touch) start.value = { x: touch.absoluteX, y: touch.absoluteY, from: Math.round(position.value) };
      })
      .onTouchesMove((event, manager) => {
        const touch = event.allTouches[0];
        if (!touch) return;
        const dx = touch.absoluteX - start.value.x;
        const dy = touch.absoluteY - start.value.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_DISTANCE) return;
        // Sideways changes reflection; up and down always scrolls the page.
        if (Math.abs(dx) > Math.abs(dy)) manager.activate();
        else manager.fail();
      })
      .onUpdate((event) => {
        let next = start.value.from - event.translationX / width.value;
        // Stretch a little past either end, then spring back.
        if (next < 0) next *= 0.25;
        if (next > total.value - 1) next = total.value - 1 + (next - (total.value - 1)) * 0.25;
        position.value = next;
      })
      .onEnd((event) => {
        const target = nextDeckIndex(start.value.from, event.translationX, event.velocityX, width.value, total.value);
        position.value = withTiming(target, settle);
        runOnJS(report)(target);
      });
    if (gestureRef) gesture.withRef(gestureRef as RefObject<GestureType>);
    return gesture;
  }, [count, gestureRef, start, position, width, total, settle, report]);

  return (
    <View className="gap-3">
      <GestureDetector gesture={pan}>
        <View onLayout={onLayout} style={{ height }} className={cardClassName}>
          {background}
          {count === 0 && placeholder}
          {items.map((item, index) => (
            <Slide key={item.key} index={index} active={index === active} position={position} width={width}>
              {typeof item.content === 'function' ? item.content(controls) : item.content}
            </Slide>
          ))}
        </View>
      </GestureDetector>
      {count > 1 && (
        <View className="flex-row items-center justify-center">
          {items.map((item, index) => (
            <Dot key={item.key} index={index} count={count} position={position} onPress={goTo} color={colors.textStrong} />
          ))}
        </View>
      )}
    </View>
  );
}
