import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button as SwiftButton, ConfirmationDialog, Host, Spacer, Text as SwiftText } from '@expo/ui/swift-ui';
import { Button } from '@/components/ui/Button';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import {
  CLEAR_DRAFTS_LABEL,
  CLEAR_DRAFTS_MESSAGE,
  clearDraftsTitle,
  type ClearDraftsButtonProps,
} from './ClearDraftsButton.types';

/**
 * iOS: the row opens SwiftUI's confirmation dialog (the system action sheet with a red
 * "Clear all" and Cancel), anchored to the row. A native dialog shows over the native
 * Drafts sheet; the gorhom ConfirmDialog would open behind it.
 */
export function ClearDraftsButton({ count, onConfirm, textStyle }: ClearDraftsButtonProps) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const [asking, setAsking] = useState(false);
  const ask = useCallback(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setAsking(true);
  }, []);
  const confirm = useCallback(() => {
    setAsking(false);
    onConfirm();
  }, [onConfirm]);
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <Button
        variant="ghost"
        onPress={ask}
        accessibilityLabel={CLEAR_DRAFTS_LABEL}
        style={{ minHeight: 44, paddingHorizontal: 0 }}
      >
        <Text style={{ ...textStyle, color: colors.error }}>{CLEAR_DRAFTS_LABEL}</Text>
      </Button>
      {/* Invisible anchor over the row; the RN button above handles the tap. */}
      <Host
        colorScheme={scheme}
        pointerEvents="none"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      >
        <ConfirmationDialog
          title={clearDraftsTitle(count)}
          titleVisibility="visible"
          isPresented={asking}
          onIsPresentedChange={setAsking}
        >
          <ConfirmationDialog.Trigger>
            <Spacer />
          </ConfirmationDialog.Trigger>
          <ConfirmationDialog.Actions>
            <SwiftButton role="destructive" label="Clear all" onPress={confirm} />
            <SwiftButton role="cancel" label="Cancel" onPress={() => setAsking(false)} />
          </ConfirmationDialog.Actions>
          <ConfirmationDialog.Message>
            <SwiftText>{CLEAR_DRAFTS_MESSAGE}</SwiftText>
          </ConfirmationDialog.Message>
        </ConfirmationDialog>
      </Host>
    </View>
  );
}
