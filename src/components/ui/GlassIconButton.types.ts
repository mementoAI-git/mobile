import type React from 'react';
import type { SFSymbol } from 'sf-symbols-typescript';

export interface GlassIconButtonProps {
  /** The SF Symbol drawn on iOS 26. */
  symbol: SFSymbol;
  /** The icon drawn everywhere else (Android, web, iOS before 26). */
  fallbackIcon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  /** Glyph colour on iOS 26 (defaults to textStrong); e.g. `colors.error` for a delete button. */
  color?: string;
}

/** Apple's toolbar button: a 44pt circle. */
export const GLASS_ICON_BUTTON_SIZE = 44;
