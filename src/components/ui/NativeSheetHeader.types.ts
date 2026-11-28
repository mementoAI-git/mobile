export interface NativeSheetHeaderProps {
  title: string;
  /** Omit for a sheet with no close button (a spacer keeps the title centred). */
  onClose?: () => void;
  closeLabel?: string;
  /** The Done (checkmark) action on the right. Omit for a close-only header. */
  onConfirm?: () => void;
  /** VoiceOver label for the checkmark. Defaults to "Done". */
  confirmLabel?: string;
  /** Shows progress on the Done button and blocks repeat taps. */
  confirming?: boolean;
  /** Dims the Done button until the sheet has something to confirm. */
  confirmDisabled?: boolean;
  /** Drop the bar's own side padding when the sheet body already pads it. */
  bare?: boolean;
}
