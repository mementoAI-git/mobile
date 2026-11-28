import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { NativeSheetHeader } from '@/components/ui/NativeSheetHeader';
import { SheetCloseButton } from '@/components/ui/SheetBarButton';
import { useInNativeSheet } from './native-sheet-context';

interface SheetHeaderProps {
  title: string;
  onClose?: () => void;
  /** Accessibility label for the close control. Defaults to "Close". */
  closeLabel?: string;
  /**
   * Adds the Done (checkmark) button. Use it on sheets whose changes apply as you
   * make them or are saved on confirm, and that have no primary action of their own.
   */
  onDone?: () => void;
  /** Accessibility label for the Done control. Defaults to "Done". */
  doneLabel?: string;
  doneDisabled?: boolean;
  doneLoading?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The standard bottom-sheet header, following iOS: a sheet with Done puts close on the
 * left and Done on the right around a centred title; a close-only sheet puts close on
 * the right. Native sheets (and any sheet with Done) use the toolbar bar
 * (NativeSheetHeader); close-only gorhom sheets keep the title left with close right.
 * Sits 8px under the grabber; keep 32px (SHEET_GROUP_GAP) between it, the body and
 * the actions.
 */
export function SheetHeader({
  title,
  onClose,
  closeLabel = 'Close',
  onDone,
  doneLabel = 'Done',
  doneDisabled,
  doneLoading,
  style,
}: SheetHeaderProps) {
  const colors = useThemeColors();
  const inNativeSheet = useInNativeSheet();
  // In a native sheet, or with Done: the iOS toolbar bar.
  if (inNativeSheet || onDone) {
    return (
      <View style={style}>
        <NativeSheetHeader
          title={title}
          onClose={onClose}
          closeLabel={closeLabel}
          onConfirm={onDone}
          confirmLabel={doneLabel}
          confirming={doneLoading}
          confirmDisabled={doneDisabled}
          bare
        />
      </View>
    );
  }
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }, style]}>
      <View style={{ flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 44 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.sheetTitle, color: colors.textStrong }}>
          {title}
        </Text>
      </View>
      {onClose ? <SheetCloseButton onPress={onClose} accessibilityLabel={closeLabel} /> : null}
    </View>
  );
}
