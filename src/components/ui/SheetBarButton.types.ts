export interface SheetBarButtonProps {
  onPress: () => void;
  /** VoiceOver label. Close defaults to "Close", Done to "Done". */
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Done only: shows progress in place of the checkmark and blocks taps. */
  loading?: boolean;
  /** Done only: 'neutral' is ink on light themes and white on dark ones, instead of orange. */
  tone?: 'brand' | 'neutral';
}

/** Apple's sheet toolbar button: a 44pt circle with a 17pt glyph. */
export const SHEET_BAR_BUTTON_SIZE = 44;
