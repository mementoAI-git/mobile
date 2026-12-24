export interface OptionsMenuItem {
  label: string;
  /** SF Symbol for the iOS menu row. */
  systemImage?: string;
  destructive?: boolean;
  onPress: () => void;
}

export interface OptionsMenuButtonProps {
  /** Read out for the ••• button, and the sheet title on Android. */
  accessibilityLabel: string;
  items: OptionsMenuItem[];
  iconColor: string;
  /** Circle behind the ••• glyph. */
  background?: string;
  /** Visible circle size; the tap area is always at least 44. */
  size?: number;
}
