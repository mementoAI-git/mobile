import type React from 'react';
import type { SFSymbol } from 'sf-symbols-typescript';

export interface ToolbarTextButtonProps {
  label: string;
  onPress: () => void;
  /** `prominent` is the screen's main action (brand-tinted glass); `glass` the secondary ones. */
  variant?: 'glass' | 'prominent';
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Shows a spinner before the label and blocks taps. */
  loading?: boolean;
  /** A small status dot before the label (the editor's autosave state). */
  dotColor?: string;
  /** An SF Symbol before the label on iOS 26 (the header streak's bolt). */
  symbol?: SFSymbol;
  /** The symbol's colour (defaults to the label colour). */
  symbolColor?: string;
  /** The icon before the label everywhere else (Android, web, iOS before 26). */
  fallbackIcon?: React.ReactNode;
  /** Prominent fill (defaults to brand); e.g. the call green for Talk. Its label stays white. */
  tint?: string;
}

/** iOS toolbar buttons are 44pt tall. */
export const TOOLBAR_BUTTON_HEIGHT = 44;
