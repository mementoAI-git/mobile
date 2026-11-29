import { Easing } from 'react-native-reanimated';

/**
 * Motion tokens from transitions.dev, for React Native.
 * Match a token by what the motion does, not by its number.
 */
export const MOTION = {
  /** Icon swap, dropdown/modal open, tabs sliding, page slide. */
  durationFast: 250,
  /** Modal/dropdown close, text swap, tooltip appear. */
  durationQuick: 150,
  /** Page slide distance. */
  distanceBase: 8,
  /** Open/close, page slide, resize, position change: cubic-bezier(0.22, 1, 0.36, 1). */
  easeSmoothOut: Easing.bezier(0.22, 1, 0.36, 1),
} as const;
