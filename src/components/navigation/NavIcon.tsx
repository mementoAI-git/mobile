import React, { useEffect } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Mask, Path, Rect } from 'react-native-svg';
import House from 'lucide-react-native/icons/house';
import ScrollText from 'lucide-react-native/icons/scroll-text';
import Compass from 'lucide-react-native/icons/compass';
import Lightbulb from 'lucide-react-native/icons/lightbulb';
import Settings from 'lucide-react-native/icons/settings';
import type { LucideIcon } from 'lucide-react-native';
import { useThemeColors } from '@/hooks/use-theme-colors';

export type NavIconName = 'overview' | 'chat' | 'stories' | 'explore' | 'insights' | 'settings';

const CHAT_BUBBLE = 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719';
const CHAT_LINES = 'M8 10h8M8 14h5';

/** Chat: a round speech bubble with two lines of text, as in the web sidebar. Lucide has no such icon. */
function ChatOutline({ size, color, strokeWidth }: { size: number; color: string; strokeWidth: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={`${CHAT_BUBBLE}${CHAT_LINES}`}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const OUTLINE: Record<NavIconName, LucideIcon | typeof ChatOutline> = {
  overview: House,
  chat: ChatOutline,
  stories: ScrollText,
  explore: Compass,
  insights: Lightbulb,
  settings: Settings,
};

/**
 * Solid versions of the same icons for the page you are on (web: filled-icons.tsx).
 * `shape` is kept and `cutout` removed, so whatever is behind shows through in every theme.
 */
const SOLID: Record<NavIconName, { shape: React.ReactNode; cutout?: React.ReactNode }> = {
  overview: {
    shape: <Path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
    cutout: <Path d="M9 22v-8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8z" fill="black" stroke="none" />,
  },
  chat: {
    shape: <Path d={CHAT_BUBBLE} />,
    cutout: <Path d={CHAT_LINES} fill="none" />,
  },
  stories: {
    shape: (
      <>
        <Path d="M4 3h13a2 2 0 0 1 2 2v12h-8a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V8H3a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2z" />
        <Path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 0 1-2 2z" />
      </>
    ),
    cutout: <Path d="M15 8h-5M15 12h-5" fill="none" />,
  },
  explore: {
    shape: <Circle cx={12} cy={12} r={10} />,
    cutout: <Path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" fill="black" stroke="none" />,
  },
  insights: {
    shape: (
      <>
        <Path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5z" />
        <Path d="M9 18h6M10 22h4" />
      </>
    ),
  },
  settings: {
    shape: <Path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />,
    cutout: <Circle cx={12} cy={12} r={3} fill="black" stroke="none" />,
  },
};

function SolidIcon({ name, size, color }: { name: NavIconName; size: number; color: string }) {
  const { shape, cutout } = SOLID[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Mask id="shape" maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
        <G fill="white" stroke="white" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">{shape}</G>
        <G stroke="black" strokeWidth={1.75} strokeLinecap="round">{cutout}</G>
      </Mask>
      <Rect width={24} height={24} fill={color} mask="url(#shape)" />
    </Svg>
  );
}

type Pose = { y: number; rotate: number; scaleX: number; scaleY: number };
const REST: Pose = { y: 0, rotate: 0, scaleX: 1, scaleY: 1 };

/**
 * One small move per icon, as in the web sidebar: the house hops, the bubble nods from its
 * tail, the scroll unrolls, the compass needle swings and settles (its disc is round, so
 * turning the whole icon moves only the needle), the bulb pops and the gear turns.
 * The first pose is where the move starts; every move ends at rest.
 */
const MOVES: Record<NavIconName, { origin: string; from: Partial<Pose>; steps: [Partial<Pose>, number][] }> = {
  overview: {
    origin: '50% 90%',
    from: { scaleX: 1.08, scaleY: 0.86 },
    steps: [[{ y: -3, scaleX: 0.97, scaleY: 1.05 }, 190], [{ scaleX: 1.04, scaleY: 0.95 }, 155], [{}, 135]],
  },
  chat: {
    origin: '15% 90%',
    from: { scaleX: 0.85, scaleY: 0.85 },
    steps: [[{ scaleX: 1.04, scaleY: 1.04, rotate: -10 }, 180], [{ rotate: 6 }, 160], [{}, 180]],
  },
  stories: {
    origin: '50% 10%',
    from: { scaleY: 0.6 },
    steps: [[{ scaleY: 1.08 }, 260], [{}, 160]],
  },
  explore: {
    origin: '50% 50%',
    from: { rotate: -120 },
    steps: [[{ rotate: 24 }, 360], [{ rotate: -10 }, 200], [{ rotate: 4 }, 140], [{}, 100]],
  },
  insights: {
    origin: '50% 50%',
    from: { scaleX: 0.8, scaleY: 0.8 },
    steps: [[{ scaleX: 1.08, scaleY: 1.08 }, 260], [{}, 160]],
  },
  settings: {
    origin: '50% 50%',
    from: { rotate: -90 },
    steps: [[{}, 600]],
  },
};

/**
 * A navigation icon in the theme's own ink, never the brand orange: an outline, or solid on
 * the page you are on. Raise `plays` on a press to run the icon's move; mounting never
 * runs it, and Reduce Motion turns it off.
 */
export const NavIcon = React.memo(function NavIcon({ name, selected, size, plays = 0 }: {
  name: NavIconName;
  selected: boolean;
  size: number;
  plays?: number;
}) {
  const colors = useThemeColors();
  const Outline = OUTLINE[name];
  const { origin } = MOVES[name];
  const y = useSharedValue(0);
  const rotate = useSharedValue(0);
  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);

  useEffect(() => {
    if (!plays) return;
    const { from, steps } = MOVES[name];
    const values = { y, rotate, scaleX, scaleY };
    for (const key of Object.keys(values) as (keyof Pose)[]) {
      const target = (pose: Partial<Pose>) => pose[key] ?? REST[key];
      values[key].value = withSequence(
        ReduceMotion.System,
        withTiming(target(from), { duration: 0 }),
        ...steps.map(([pose, duration]) => withTiming(target(pose), { duration, easing: Easing.out(Easing.quad) })),
      );
    }
  }, [name, plays, y, rotate, scaleX, scaleY]);

  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.value },
      { rotate: `${rotate.value}deg` },
      { scaleX: scaleX.value },
      { scaleY: scaleY.value },
    ],
  }));

  return (
    <Animated.View style={[{ width: size, height: size, transformOrigin: origin }, motion]}>
      {selected
        ? <SolidIcon name={name} size={size} color={colors.textStrong} />
        : <Outline size={size} color={colors.textBase} strokeWidth={1.75} />}
    </Animated.View>
  );
});
