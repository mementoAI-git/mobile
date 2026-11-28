export interface NativeSheetHeaderProps {
  title: string;
  /** Omit for a sheet with no close button (a spacer keeps the title centred). */
  onClose?: () => void;
  closeLabel?: string;
  /** The confirm action on the right (Save). Omit for a close-only header. */
  onConfirm?: () => void;
  confirmLabel?: string;
  /** Shows progress on the confirm button and blocks repeat taps. */
  confirming?: boolean;
  /** Drop the bar's own side padding when the sheet body already pads it. */
  bare?: boolean;
}
