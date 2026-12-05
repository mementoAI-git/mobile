import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { COLORS } from '@/constants/tokens';

const PIECES = 42;
const FALL_MS = 2600;

type Piece = {
  x: number;
  drift: number;
  delay: number;
  spin: number;
  width: number;
  height: number;
  color: string;
  round: boolean;
};

/** Deterministic spread, so the burst looks the same each time and needs no Math.random in render. */
function makePieces(width: number, palette: string[]): Piece[] {
  return Array.from({ length: PIECES }, (_, i) => {
    const t = (i * 0.618034) % 1; // golden-ratio spacing across the width
    const u = ((i * 7) % PIECES) / PIECES;
    return {
      x: t * width,
      drift: (u - 0.5) * 120,
      delay: (i % 7) * 60,
      spin: (u > 0.5 ? 1 : -1) * (360 + u * 540),
      width: 6 + (i % 3) * 2,
      height: i % 4 === 0 ? 6 + (i % 3) * 2 : 12,
      color: palette[i % palette.length],
      round: i % 4 === 0,
    };
  });
}

function ConfettiPiece({ piece, height }: { piece: Piece; height: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(piece.delay, withTiming(1, { duration: FALL_MS, easing: Easing.out(Easing.quad) }));
  }, [piece.delay, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value < 0.75 ? 1 : 1 - (progress.value - 0.75) / 0.25,
    transform: [
      { translateX: piece.x + piece.drift * progress.value },
      { translateY: -24 + progress.value * height },
      { rotate: `${piece.spin * progress.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.piece,
        { width: piece.width, height: piece.height, backgroundColor: piece.color, borderRadius: piece.round ? piece.width / 2 : 2 },
        style,
      ]}
    />
  );
}

/**
 * A one-off confetti burst over its parent (celebrations): brand-warm pieces fall, spin and
 * fade in about 2.6 s, then stay gone. Never takes touches. Skipped when the person has
 * Reduce Motion on.
 */
export function Confetti({ height: fallHeight }: { height?: number }) {
  const colors = useThemeColors();
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  // The app's own bright tokens: brand orange plus the group colours.
  const palette = useMemo(() => [
    colors.brand,
    COLORS.beneficiaryGroupYellow,
    COLORS.beneficiaryGroupBlue,
    COLORS.beneficiaryGroupPink,
    COLORS.beneficiaryGroupGreen,
    COLORS.beneficiaryGroupPurple,
  ], [colors.brand]);
  const pieces = useMemo(() => makePieces(width, palette), [palette, width]);
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => <ConfettiPiece key={i} piece={piece} height={fallHeight ?? height * 0.8} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, left: 0 },
});
