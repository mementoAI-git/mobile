import React from 'react';
import { Platform } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import type { NativeDateSheetProps } from './NativeDateSheet.types';

/** Android: the system date dialog. (iOS uses NativeDateSheet.ios.tsx.) */
export function NativeDateSheet({ visible, value, maximumDate, onConfirm, onClose }: NativeDateSheetProps) {
  const colors = useThemeColors();
  const appearance = useResolvedAppearance();
  if (!visible || Platform.OS === 'web') return null;
  return (
    <DateTimePicker
      value={value}
      mode="date"
      display="default"
      maximumDate={maximumDate}
      themeVariant={appearance === 'light' ? 'light' : 'dark'}
      accentColor={colors.brand}
      onChange={(event: DateTimePickerEvent, date?: Date) => {
        if (event.type === 'set' && date) onConfirm(date);
        onClose();
      }}
    />
  );
}
