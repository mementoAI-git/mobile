import React, { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation, Easing, useAnimatedProps, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { beamColors } from './effect-frames';
import { NativeVoiceBeamView } from './native-effects';
import { useResolvedAppearance } from '@/hooks/use-theme-colors';
import { useAppActive, useReducedMotion } from './thinking-orb/theme';

/** The beam covers the bottom half of the screen and has faded out by the middle. */
const SCREEN_FRACTION = 0.5;
/** One trip of the colours around the border, in ms. */
const FLOW_MS = 7000;
/** Corner radius of phones with a home indicator, so the light follows the glass. */
const DEVICE_CORNER_RADIUS = 52;

/**
 * Native port of the web mobile VoiceBeam (`type="mobile"`). While voice mode
 * is on, light flows around the bottom and sides of the screen, following the
 * rounded corners and fading out by the middle. When Memento speaks, the edge
 * brightens and a soft swell rises from the base with the playback level.
 * Never captures audio. The animation runs here on Reanimated; the drawing is
 * the native MementoVoiceBeam view (modules/memento-effects), which mirrors the
 * react-native-skia scene this used to be: the halo stroke and edge line coloured
 * by a turning sweep gradient and softened by blur masks, five radial lobes, and a
 * dst-in fade towards the middle of the screen.
 */
export function VoiceScreenBeam({ active, level }: { active: boolean; level: () => number }) {
  const appearance = useResolvedAppearance();
  const appActive = useAppActive();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const height = Math.round(screenHeight * SCREEN_FRACTION);
  const radius = insets.bottom > 0 ? DEVICE_CORNER_RADIUS : 0;
  const presence = useSharedValue(0);
  const speak = useSharedValue(0);
  const flow = useSharedValue(0);

  useEffect(() => {
    presence.value = withTiming(active ? 1 : 0, { duration: 500 });
  }, [active, presence]);

  useEffect(() => {
    if (!active || !appActive || reduced) return;
    flow.value = 0;
    flow.value = withRepeat(withTiming(1, { duration: FLOW_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(flow);
  }, [active, appActive, reduced, flow]);

  useEffect(() => {
    if (!active || !appActive) { speak.value = withTiming(0, { duration: 500 }); return; }
    const id = setInterval(() => {
      const next = Math.min(1, Math.max(0, level()));
      // Follows each syllable like an equaliser: quick to rise, a touch slower to fall.
      speak.value = withTiming(next, { duration: next > speak.value ? 70 : 220 });
    }, 50);
    return () => clearInterval(id);
  }, [active, appActive, level, speak]);

  const dark = appearance !== 'light';
  const { sweepColors, lobeColors } = useMemo(() => beamColors(dark), [dark]);
  const animatedProps = useAnimatedProps(() => ({ presence: presence.value, speak: speak.value, flow: flow.value }));

  return (
    <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height }}>
      <AnimatedBeam style={{ flex: 1 }} dark={dark} cornerRadius={radius} sweepColors={sweepColors} lobeColors={lobeColors}
        animatedProps={animatedProps} />
    </View>
  );
}

const AnimatedBeam = Animated.createAnimatedComponent(NativeVoiceBeamView);

/* Screens that draw the beam themselves (behind their own content) hide the app-wide one. */
let hosts = 0;
const listeners = new Set<() => void>();
function notify() { listeners.forEach((listener) => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** While `hosting`, this screen draws the beam itself and the app-wide one stands aside. */
export function useHostVoiceBeam(hosting: boolean) {
  useEffect(() => {
    if (!hosting) return;
    hosts += 1;
    notify();
    return () => { hosts -= 1; notify(); };
  }, [hosting]);
}

/** Whether a screen is drawing the beam itself. */
export function useVoiceBeamHosted() {
  return useSyncExternalStore(subscribe, () => hosts > 0);
}
