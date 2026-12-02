export interface NativeDateSheetProps {
  /** Whether the sheet (iOS) or dialog (Android) is showing. */
  visible: boolean;
  title: string;
  value: Date;
  maximumDate?: Date;
  /** Called with the chosen date when people tap Done (iOS) or OK (Android). */
  onConfirm: (date: Date) => void;
  onClose: () => void;
}
