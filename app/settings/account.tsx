import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  NativeModules,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView } from 'react-native-safe-area-context';
import Trash2 from 'lucide-react-native/icons/trash';
import { Passkey } from 'react-native-passkey';
import * as Haptics from '@/lib/haptics';
import * as SecureStore from 'expo-secure-store';
import { useRouter } from 'expo-router';
import { Button, ResponsiveScreen } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import { TYPE } from '@/constants/typography';
import { COLORS } from '@/constants/tokens';
import { storageKeys } from '@/constants/storage-keys';
import { classifyPasskeyError } from '@/features/security/security-flow';
import {
  useDeletePasskey,
  useRegisterPasskey,
} from '@/hooks/mutations/use-passkey-mutations';
import { usePasskeys } from '@/hooks/queries/use-passkeys';
import { useTwoFactorSettingsLogic } from '@/hooks/use-two-factor-settings-logic';
import { useVaultLockStore } from '@/features/security/vault-lock.store';
import { useAuthStore, useUiStore, useUserStore } from '@/store';


// On iPhone a passkey is created with Face ID and saved to iCloud Keychain, so we name it after Face ID.
const IS_IOS = Platform.OS === 'ios';
const FACE_ID_LABEL = IS_IOS ? 'Face ID sign-in' : 'Passkey';

function formatAddedDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function SecuritySettingsScreen() {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const router = useRouter();
  const openSheet = useUiStore((state) => state.openSheet);
  const auth = useAuthStore((state) => state.token);
  const user = useUserStore((state) => state.user);
  const { data: passkeys = [] } = usePasskeys();
  const registerPasskey = useRegisterPasskey();
  const deletePasskey = useDeletePasskey();
  const twoFactor = useTwoFactorSettingsLogic();
  const lockTimeoutMinutes = useVaultLockStore((state) => state.lockTimeoutMinutes);
  const setLockTimeout = useVaultLockStore((state) => state.setLockTimeout);
  const [fallbackOffered, setFallbackOffered] = useState(false);
  const [fallbackEnabled, setFallbackEnabled] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(storageKeys.biometricsEnabled).then((value) => {
      setFallbackEnabled(value === 'true');
    });
  }, []);

  useEffect(() => {
    if (twoFactor.setupData) {
      openSheet('setup-two-factor', { setupData: twoFactor.setupData });
    }
  }, [openSheet, twoFactor.setupData]);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  const handleAddPasskey = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMessage(null);
    if (!Passkey.isSupported() || !NativeModules.Passkey) {
      setFallbackOffered(true);
      return;
    }
    try {
      await registerPasskey.mutateAsync();
      setFallbackEnabled(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      const kind = classifyPasskeyError(error);
      if (kind === 'cancelled') return;
      if (kind === 'duplicate') {
        setMessage(`${FACE_ID_LABEL} is already set up on this device.`);
      } else if (kind === 'unsupported' || kind === 'unavailable' || kind === 'configuration') {
        setFallbackOffered(true);
      } else {
        setMessage(`${FACE_ID_LABEL} setup couldn’t be completed. Try again.`);
      }
    }
  }, [registerPasskey]);

  const enableFallback = useCallback(async () => {
    const refreshToken = auth?.refresh_token;
    if (!refreshToken || !user?.email) {
      setMessage('Sign in again before enabling biometric fallback.');
      return;
    }
    try {
      await SecureStore.setItemAsync(
        storageKeys.biometricsRefreshToken,
        refreshToken,
        {
          requireAuthentication: true,
          authenticationPrompt: 'Enable biometric sign-in',
        },
      );
      await SecureStore.setItemAsync(storageKeys.biometricsEmail, user.email);
      await SecureStore.setItemAsync(storageKeys.biometricsEnabled, 'true');
      setFallbackEnabled(true);
      setFallbackOffered(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setMessage('Biometric fallback could not be enabled on this device.');
    }
  }, [auth?.refresh_token, user?.email]);

  const requestDeletePasskey = useCallback((credentialId: string) => {
    openSheet('security-confirmation', {
      kind: 'delete-passkey',
      onConfirm: () => deletePasskey.mutateAsync(credentialId),
    });
  }, [deletePasskey, openSheet]);

  const lockLabel = LOCK_OPTIONS.find((option) => option.minutes === lockTimeoutMinutes)?.label ?? 'Off';
  const chooseLock = useCallback(() => {
    openSheet('select', {
      title: 'Lock with Face ID',
      value: String(lockTimeoutMinutes),
      options: LOCK_OPTIONS.map((option) => ({ label: option.label, value: String(option.minutes) })),
      onValueChange: (value: string) => void setLockTimeout(Number(value)),
    });
  }, [lockTimeoutMinutes, openSheet, setLockTimeout]);

  const passkeysLabel = IS_IOS ? 'Face ID' : 'Passkeys';
  const trash = (onPress: () => void, label: string) => (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.trash}
    >
      <Trash2 size={18} color={COLORS.error} strokeWidth={1.75} />
    </TouchableOpacity>
  );

  // Grouped lists as on web's Swift Security page: sign-in (password and 2-factor), then passkeys.
  // Vault Lock is phone-only, so it gets its own tray.
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <SettingsSubpageHeader title="Security" onBack={handleBack} />

      <View className="flex-1">
        <ResponsiveScreen maxWidth={720}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <SettingsListGroup
              accessibilityLabel="Sign-in"
              footer={twoFactor.error && !twoFactor.setupData ? (
                <Text style={{ ...TYPE.bodySmall, color: COLORS.error }}>{twoFactor.error}</Text>
              ) : undefined}
            >
              <SettingsListRow label="Password" action="Change password" onPress={() => openSheet('change-password')} />
              <SettingsListRow
                label="2-Factor Authentication"
                value={twoFactor.is2FAEnabled ? 'On' : undefined}
                action={twoFactor.is2FAEnabled ? 'Turn off' : 'Set up'}
                onPress={twoFactor.is2FAEnabled ? twoFactor.handleDisable : twoFactor.handleSetup}
                disabled={twoFactor.loading}
                accessibilityLabel={twoFactor.is2FAEnabled ? 'Turn off 2-Factor Authentication' : 'Set up 2-Factor Authentication'}
              />
            </SettingsListGroup>

            <SettingsListGroup
              accessibilityLabel={passkeysLabel}
              footer={
                <View style={{ gap: 12 }}>
                  {passkeys.length === 0 && !fallbackEnabled ? (
                    <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }}>
                      {IS_IOS
                        ? 'Sign in with Face ID instead of your password. It’s saved as a passkey in iCloud Keychain, so it works on your other Apple devices too.'
                        : 'Sign in without a password using your fingerprint, face, or screen lock.'}
                    </Text>
                  ) : null}
                  {fallbackOffered ? (
                    <View style={{ gap: 8 }}>
                      <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }}>
                        {IS_IOS
                          ? 'We couldn’t save a passkey, but you can still sign in with Face ID on this iPhone.'
                          : 'Passkeys aren’t available here. You can still protect quick sign-in with your fingerprint or face on this device.'}
                      </Text>
                      <Button variant="secondary" size="md" rounded="full" className="h-10 self-start" onPress={enableFallback}>
                        {IS_IOS ? 'Turn on Face ID' : 'Turn on biometric sign-in'}
                      </Button>
                    </View>
                  ) : null}
                  {message ? <Text style={{ ...TYPE.bodySmall, color: COLORS.error }}>{message}</Text> : null}
                </View>
              }
            >
              <SettingsListRow
                label={passkeysLabel}
                action={registerPasskey.isPending ? 'Adding…' : IS_IOS ? 'Set up' : 'Add passkey'}
                onPress={handleAddPasskey}
                disabled={registerPasskey.isPending || deletePasskey.isPending}
                accessibilityLabel={IS_IOS ? 'Set up Face ID' : 'Add a passkey'}
              />
              {passkeys.map((passkey, index) => {
                const credentialId = passkey.credential_id || passkey.id || '';
                const createdAt = formatAddedDate(passkey.created_at);
                return (
                  <SettingsListRow
                    key={credentialId || `passkey-${index}`}
                    label={passkey.device_name || passkey.name || `${Platform.OS} passkey`}
                    value={createdAt ? `Added ${createdAt}` : undefined}
                    trailing={credentialId ? trash(() => requestDeletePasskey(credentialId), 'Remove passkey') : undefined}
                  />
                );
              })}
              {fallbackEnabled ? (
                <SettingsListRow
                  label="Biometric sign-in"
                  value="Not a passkey"
                  trailing={trash(() => openSheet('security-confirmation', {
                    kind: 'disable-biometric-fallback',
                    onConfirm: async () => {
                      await Promise.all([
                        SecureStore.deleteItemAsync(storageKeys.biometricsRefreshToken),
                        SecureStore.deleteItemAsync(storageKeys.biometricsEmail),
                        SecureStore.deleteItemAsync(storageKeys.biometricsEnabled),
                      ]);
                      setFallbackEnabled(false);
                    },
                  }), 'Turn off biometric sign-in')}
                />
              ) : null}
            </SettingsListGroup>

            <SettingsListGroup
              accessibilityLabel="Vault Lock"
              footer="Ask for Face ID or your passcode when you come back to Memento after a while."
            >
              <SettingsListRow label="Lock with Face ID" value={lockLabel} onPress={chooseLock} />
            </SettingsListGroup>
          </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}

const LOCK_OPTIONS = [
  { label: 'Off', minutes: -1 },
  { label: 'Immediately', minutes: 0 },
  { label: 'After 1 minute', minutes: 1 },
  { label: 'After 5 minutes', minutes: 5 },
  { label: 'After 15 minutes', minutes: 15 },
];

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingTop: 16, paddingBottom: 48, gap: 24 },
  // 44px tap target for the remove buttons.
  trash: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
});
