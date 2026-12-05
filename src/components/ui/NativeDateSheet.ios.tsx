import React, { useEffect, useState } from 'react';
import * as Haptics from '@/lib/haptics';
import { BottomSheet, Button, DatePicker, HStack, Host, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  controlSize,
  datePickerStyle,
  font,
  frame,
  labelStyle,
  labelsHidden,
  padding,
  preferredColorScheme,
  presentationDragIndicator,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import type { NativeDateSheetProps } from './NativeDateSheet.types';

/**
 * A system bottom sheet holding the iOS date wheel: title and close button, the wheel, then Done.
 * It's a real SwiftUI sheet, so it sits above the app's own sheets and takes the system look
 * (Liquid Glass buttons on iOS 26).
 */
export function NativeDateSheet({ visible, title, value, maximumDate, onConfirm, onClose }: NativeDateSheetProps) {
  const colors = useThemeColors();
  // Follow the app's appearance, not the system's.
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  return (
    <Host matchContents colorScheme={scheme} style={{ position: 'absolute', width: 0, height: 0 }}>
      <BottomSheet
        isPresented={visible}
        onIsPresentedChange={(presented) => { if (!presented) onClose(); }}
        fitToContents
      >
        <VStack spacing={16} modifiers={[padding({ horizontal: 20, top: 20, bottom: 12 }), presentationDragIndicator('visible'), preferredColorScheme(scheme)]}>
          <HStack>
            <Text modifiers={[font({ size: 20, weight: 'semibold', design: 'rounded' })]}>{title}</Text>
            <Spacer />
            <Button
              label="Close"
              systemImage="xmark"
              onPress={onClose}
              modifiers={[labelStyle('iconOnly'), buttonStyle('glass'), controlSize('large')]}
            />
          </HStack>
          <DatePicker
            selection={draft}
            displayedComponents={['date']}
            range={maximumDate ? { end: maximumDate } : undefined}
            onDateChange={setDraft}
            modifiers={[datePickerStyle('wheel'), labelsHidden()]}
          />
          <Button
            onPress={() => {
              Haptics.selectionAsync();
              onConfirm(draft);
            }}
            modifiers={[buttonStyle('glassProminent'), controlSize('extraLarge'), tint(colors.brand)]}
          >
            <Text modifiers={[frame({ maxWidth: 10000 }), font({ size: 17, weight: 'semibold', design: 'rounded' })]}>Done</Text>
          </Button>
        </VStack>
      </BottomSheet>
    </Host>
  );
}
