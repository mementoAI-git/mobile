import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from '@/lib/haptics';
import { useRouter } from 'expo-router';
import { ResponsiveScreen } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import { PRIVACY_URL, TERMS_URL } from '@/lib/env';
import { useLogoutOtherDevices } from '@/hooks/mutations/use-auth-mutations';
import { useUiStore } from '@/store';
import { TYPE } from '@/constants/typography';

/**
 * Privacy & account, as web's Swift page: your data (export, with how we protect it as a quiet
 * note), then the account (log out of other devices, delete account).
 */
export default function PrivacySettingsScreen() {
  const COLORS = useThemeColors();
  const router = useRouter();
  const openSheet = useUiStore((state) => state.openSheet);
  const logoutOtherDevices = useLogoutOtherDevices();

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  const openLegalUrl = useCallback((url: string) => {
    Haptics.selectionAsync();
    Linking.openURL(url);
  }, []);

  const requestDeletion = useCallback(() => {
    router.push('/settings/delete-account' as any);
  }, [router]);

  const logOutOthers = useCallback(() => {
    openSheet('security-confirmation', {
      kind: 'logout-all-devices',
      onConfirm: async () => {
        await logoutOtherDevices.mutateAsync();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      },
    });
  }, [logoutOtherDevices, openSheet]);

  const link = { ...TYPE.bodySmall, color: COLORS.brand };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <SettingsSubpageHeader title="Privacy & Account" onBack={handleBack} />

      <View className="flex-1">
        <ResponsiveScreen maxWidth={720}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 48, gap: 24 }}
          >
            <SettingsListGroup
              accessibilityLabel="Your data"
              footer={
                <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }}>
                  Memento encrypts your information in transit and at rest, deletes it when you ask, and never sells it. Read the{' '}
                  <Text onPress={() => openLegalUrl(PRIVACY_URL)} style={link}>Privacy Policy</Text>
                  {' '}and{' '}
                  <Text onPress={() => openLegalUrl(TERMS_URL)} style={link}>Terms</Text>.
                </Text>
              }
            >
              <SettingsListRow label="Export your archive" onPress={() => openSheet('export-archive')} />
            </SettingsListGroup>

            <SettingsListGroup accessibilityLabel="Account">
              <SettingsListRow
                label="Log out of other devices"
                onPress={logOutOthers}
                disabled={logoutOtherDevices.isPending}
              />
              <SettingsListRow label="Delete account" tone="destructive" onPress={requestDeletion} />
            </SettingsListGroup>
          </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}
