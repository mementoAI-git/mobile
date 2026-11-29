import React, { useCallback } from 'react';
import { Alert, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '@/components/ui/Button';
import { useThemeColors } from '@/hooks/use-theme-colors';
import {
  CLEAR_DRAFTS_LABEL,
  CLEAR_DRAFTS_MESSAGE,
  clearDraftsTitle,
  type ClearDraftsButtonProps,
} from './ClearDraftsButton.types';

/**
 * Android: the platform alert dialog confirms. (The gorhom ConfirmDialog would open
 * behind the native Drafts sheet.) iOS uses ClearDraftsButton.ios.tsx.
 */
export function ClearDraftsButton({ count, onConfirm, textStyle }: ClearDraftsButtonProps) {
  const colors = useThemeColors();
  const ask = useCallback(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(clearDraftsTitle(count), CLEAR_DRAFTS_MESSAGE, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: onConfirm },
    ]);
  }, [count, onConfirm]);
  return (
    <Button
      variant="ghost"
      onPress={ask}
      accessibilityLabel={CLEAR_DRAFTS_LABEL}
      style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 0 }}
    >
      <Text style={{ ...textStyle, color: colors.error }}>{CLEAR_DRAFTS_LABEL}</Text>
    </Button>
  );
}
