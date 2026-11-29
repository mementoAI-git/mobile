export interface GlassTab<K extends string = string> {
  key: K;
  label: string;
}

export interface GlassTabsProps<K extends string = string> {
  tabs: readonly GlassTab<K>[];
  selected: K;
  onSelect: (key: K) => void;
  /** Horizontal inset of the first and last tab, so the row can scroll edge to edge. */
  inset?: number;
  accessibilityLabel?: string;
}

/** Tab capsules are 40pt tall; the row reserves room for the glass rim around them. */
export const GLASS_TAB_HEIGHT = 40;
