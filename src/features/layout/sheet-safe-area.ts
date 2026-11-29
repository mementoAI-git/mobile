export function getSheetBottomPadding(bottomInset: number, minimumSpacing: number) {
  return Math.max(0, bottomInset) + minimumSpacing;
}

/** Space below a sheet's bottom CTA: 8px above the home indicator (12px floor on devices without one). */
export const SHEET_CTA_BOTTOM_SPACING = 8;
export function getSheetActionsBottomPadding(bottomInset: number) {
  return Math.max(bottomInset, 12) + SHEET_CTA_BOTTOM_SPACING;
}

/**
 * Space below the CTA in a native (formSheet) sheet. iOS already keeps the sheet's
 * content clear of the home indicator (and a floating iOS 26 sheet doesn't reach
 * it), so only the 8px gap is ours; Android's sheet doesn't, so it gets the full padding.
 */
export function getNativeSheetBottomPadding(bottomInset: number, os: string) {
  return os === 'ios' ? SHEET_CTA_BOTTOM_SPACING : getSheetActionsBottomPadding(bottomInset);
}

export function getSheetTopInset(topInset: number) {
  return Math.max(0, topInset);
}

// Measure the header gap from the bottom of the visible 4px drag indicator.
export const SHEET_HEADER_GAP = 8;
export const SHEET_HEADER_HANDLE_STYLE = {
  height: 8 + 4 + SHEET_HEADER_GAP,
  paddingTop: 8,
  paddingBottom: SHEET_HEADER_GAP,
} as const;

export const SHEET_CLOSE_BUTTON_STYLE = {
  width: 44,
  height: 44,
  minHeight: 44,
  borderRadius: 22,
  paddingHorizontal: 0,
  paddingVertical: 0,
  flexShrink: 0,
} as const;

// Sheet structure: header, body and actions are 32px apart; sections inside the body 24px.
export const SHEET_GROUP_GAP = 32;
export const SHEET_SECTION_GAP = 24;
