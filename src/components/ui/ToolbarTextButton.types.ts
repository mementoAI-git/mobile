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
}

/** iOS toolbar buttons are 44pt tall. */
export const TOOLBAR_BUTTON_HEIGHT = 44;
