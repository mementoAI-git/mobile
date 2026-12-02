import React from 'react';
import { Text, View } from 'react-native';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { SHEET_BAR_BUTTON_SIZE, SheetCloseButton, SheetDoneButton } from './SheetBarButton';
import type { NativeSheetHeaderProps } from './NativeSheetHeader.types';

/**
 * The top bar of a sheet, laid out like an iOS sheet toolbar with a centred title. With Done:
 * close (xmark) on the left, Done (checkmark) on the right. Close-only: close on the right,
 * like Apple's information sheets. Used everywhere: on iOS 26 the buttons are SwiftUI Liquid
 * Glass (SheetBarButton.ios.tsx). A SwiftUI toolbar drew the same glass but left no room for the
 * rim that keeps the close button from reading as a flat disc on the opaque sheet.
 */
export function NativeSheetHeader({
  title,
  onClose,
  closeLabel = 'Close',
  onConfirm,
  confirmLabel = 'Done',
  confirming = false,
  confirmDisabled = false,
  bare = false,
}: NativeSheetHeaderProps) {
  const colors = useThemeColors();
  const spacer = <View style={{ width: SHEET_BAR_BUTTON_SIZE }} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: bare ? 0 : 16, paddingTop: 12, gap: 12 }}>
      {onConfirm && onClose ? <SheetCloseButton onPress={onClose} accessibilityLabel={closeLabel} /> : spacer}
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={[TYPE.sheetTitle, { flex: 1, textAlign: 'center', color: colors.textStrong }]}
      >
        {title}
      </Text>
      {onConfirm ? (
        <SheetDoneButton
          onPress={onConfirm}
          accessibilityLabel={confirmLabel}
          loading={confirming}
          disabled={confirmDisabled}
        />
      ) : onClose ? (
        <SheetCloseButton onPress={onClose} accessibilityLabel={closeLabel} />
      ) : (
        // Keeps the title centred.
        spacer
      )}
    </View>
  );
}
