import type { StyleProp, ViewStyle } from 'react-native';
import type { IMemory } from '@/types';

export interface StoryActionsButtonProps {
  memory: IMemory;
  /** VoiceOver label, e.g. "Options for <title>". */
  accessibilityLabel: string;
  /** Visible circle diameter (the tap area is at least 44pt). */
  size?: number;
  /** Glyph size off iOS; iOS sizes the SF Symbol from `size` (Apple's overlay-button proportions). */
  iconSize?: number;
  iconColor: string;
  /** Circle fill; omit for a bare glyph. */
  background?: string;
  /**
   * A 44pt Liquid Glass toolbar circle on iOS 26 (screen headers, beside GlassIconButton).
   * Elsewhere it falls back to `size` and `background`.
   */
  glass?: boolean;
  /** `vertical` draws ⋮ instead of •••. */
  vertical?: boolean;
  /** Positioning (e.g. absolute in a card corner). */
  style?: StyleProp<ViewStyle>;
  className?: string;
  /** After the story is deleted (the story page leaves itself). */
  onDeleted?: () => void;
}

export const STORY_ACTIONS_TAP_SIZE = 44;
