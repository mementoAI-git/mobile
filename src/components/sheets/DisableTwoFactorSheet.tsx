import { toast } from '@/components/ui/Toast';
import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SheetScrollView, SheetTextInput } from './SheetScrollView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from '@/lib/haptics';
import { Button, PasswordInput, TextInput } from '@/components/ui';
import { TYPE } from '@/constants/typography';
import { useProfile } from '@/hooks/queries/use-profile';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP, getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';
import { SheetHeader } from './SheetHeader';
import { sanitizeTotpCode } from '@/features/security/two-factor-setup';
import { del } from '@/api/mutations';
import endpoint from '@/api/endpoint';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/constants/query-keys';

interface DisableTwoFactorSheetProps {
  onClose?: () => void;
}

export function DisableTwoFactorSheet({ onClose }: DisableTwoFactorSheetProps) {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const hasPassword = profile?.has_password === true;

  const [mode, setMode] = useState<'code' | 'password'>('code');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const switchMode = () => {
    Haptics.selectionAsync();
    setMode((m) => (m === 'code' ? 'password' : 'code'));
    setValue('');
    setError('');
  };

  const submit = async () => {
    if (mode === 'code') {
      const code = sanitizeTotpCode(value);
      if (code.length !== 6) {
        setError('Enter the 6-digit code from your authenticator app.');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
    }
    if (mode === 'password' && !value.trim()) {
      setError('Enter your account password.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setLoading(true);
    setError('');
    try {
      const proof =
        mode === 'code'
          ? { code: sanitizeTotpCode(value) }
          : { password: value.trim() };
      await del(endpoint.disable2FA, { data: proof });
      await queryClient.invalidateQueries({ queryKey: queryKeys.profile });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast('Two-factor authentication is off.', 'success');
      onClose?.();
    } catch (err: any) {
      const message =
        err?.message ?? "Couldn't turn off two-factor authentication.";
      setError(message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <SheetHeader
        title="Turn off 2FA"
        onClose={() => onClose?.()}
        style={styles.header}
      />

      <SheetScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
      >
        <Text style={[TYPE.bodySmall, styles.copy]}>
          Confirm your identity to turn off two-factor authentication.
        </Text>

        {mode === 'code' ? (
          <View style={styles.field}>
            <Text style={[TYPE.label, styles.label]}>Authenticator code</Text>
            <TextInput
              bordered
              InputComponent={SheetTextInput}
              accessibilityLabel="Authenticator code"
              value={value}
              onChangeText={(v) => {
                setValue(sanitizeTotpCode(v));
                setError('');
              }}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
            />
          </View>
        ) : (
          <View style={styles.field}>
            <Text style={[TYPE.label, styles.label]}>Account password</Text>
            <PasswordInput
              bordered
              InputComponent={SheetTextInput}
              accessibilityLabel="Account password"
              value={value}
              onChangeText={(v) => {
                setValue(v);
                setError('');
              }}
              placeholder="Enter your password"
            />
          </View>
        )}

        {error ? (
          <Text style={[TYPE.metadata, styles.error]}>{error}</Text>
        ) : null}

        {hasPassword ? (
          <TouchableOpacity
            onPress={switchMode}
            accessibilityRole="button"
            style={styles.linkButton}
          >
            <Text style={[TYPE.buttonSmall, styles.action]}>
              {mode === 'code'
                ? 'Use your password instead'
                : 'Use your authenticator code instead'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </SheetScrollView>

      <View
        style={[
          styles.actions,
          {
            paddingBottom: getSheetActionsBottomPadding(insets.bottom),
          },
        ]}
      >
        <Button
          variant="secondary"
          size="lg"
          rounded="full"
          className="h-14 flex-1"
          onPress={onClose}
        >
          Go back
        </Button>
        <Button
          variant="destructive"
          size="lg"
          rounded="full"
          className="h-14 flex-1"
          loading={loading}
          disabled={!value.trim()}
          onPress={submit}
        >
          Turn off 2FA
        </Button>
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20 },
    body: {
      paddingHorizontal: 20,
      paddingTop: SHEET_GROUP_GAP,
      paddingBottom: SHEET_GROUP_GAP - 12,
      gap: SHEET_SECTION_GAP,
    },
    copy: { color: COLORS.textWeak },
    field: { gap: 8 },
    label: { color: COLORS.textStrong },
    linkButton: {
      alignSelf: 'flex-start',
      minHeight: 44,
      justifyContent: 'center',
    },
    action: { color: COLORS.brand },
    error: { color: COLORS.error, marginTop: 4 },
    actions: {
      flexDirection: 'row',
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: COLORS.sheet,
    },
  });
