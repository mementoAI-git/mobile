import type { TextStyle } from 'react-native';

export interface ClearDraftsButtonProps {
  /** How many drafts will go; shown in the confirmation title. */
  count: number;
  /** Runs only after the person confirms. */
  onConfirm: () => void;
  /** The draft list's action type (TYPE-based), so the row matches the list. */
  textStyle: TextStyle;
}

export const CLEAR_DRAFTS_LABEL = 'Clear all drafts';
export const clearDraftsTitle = (count: number) =>
  count === 1 ? 'Clear your draft?' : `Clear all ${count} drafts?`;
export const CLEAR_DRAFTS_MESSAGE = 'This can’t be undone.';
