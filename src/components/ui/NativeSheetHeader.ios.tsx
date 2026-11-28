import React from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button, Host, ProgressView } from '@expo/ui/swift-ui';
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled,
  labelStyle,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { TYPE } from '@/constants/typography';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import type { NativeSheetHeaderProps } from './NativeSheetHeader.types';

/**
 * The top bar of a native sheet, laid out like an iOS sheet toolbar: close on the left,
 * title in the middle, confirm on the right. The buttons are SwiftUI buttons, so they take
 * the system look (Liquid Glass on iOS 26).
 */
export function NativeSheetHeader({
  title,
  onClose,
  closeLabel = 'Close',
  onConfirm,
  confirmLabel = 'Save',
  confirming = false,
  bare = false,
}: NativeSheetHeaderProps) {
  const colors = useThemeColors();
  // Follow the app's appearance, not the system's.
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: bare ? 0 : 16, paddingTop: 12, gap: 12 }}>
      {onClose ? <Host matchContents colorScheme={scheme}>
        <Button
          label={closeLabel}
          systemImage="xmark"
          onPress={() => {
            Haptics.selectionAsync();
            onClose?.();
          }}
          modifiers={[labelStyle('iconOnly'), buttonStyle('glass'), buttonBorderShape('circle'), controlSize('large')]}
        />
      </Host> : <View style={{ width: 44 }} />}
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={[TYPE.sheetTitle, { flex: 1, textAlign: 'center', color: colors.textStrong }]}
      >
        {title}
      </Text>
      {onConfirm ? (
        <Host matchContents colorScheme={scheme}>
          {confirming ? (
            <ProgressView />
          ) : (
            <Button
              label={confirmLabel}
              systemImage="checkmark"
              onPress={onConfirm}
              modifiers={[
                labelStyle('iconOnly'),
                buttonStyle('glassProminent'),
                buttonBorderShape('circle'),
                controlSize('large'),
                tint(colors.brand),
                disabled(confirming),
              ]}
            />
          )}
        </Host>
      ) : (
        // Keeps the title centred.
        <View style={{ width: 44 }} />
      )}
    </View>
  );
}
