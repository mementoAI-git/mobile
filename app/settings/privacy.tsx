import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import {
  Linking,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from '@/lib/haptics';
import { useRouter } from 'expo-router';
import { Button, ResponsiveScreen } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { UiShieldTick } from '@/components/ui/icons/SettingsIcons';
import { PRIVACY_URL, TERMS_URL } from '@/lib/env';
import { useUiStore } from '@/store';
import { COLORS } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';


export default function PrivacySettingsScreen() {
  const COLORS = useThemeColors();
  const router = useRouter();
  const openSheet = useUiStore((state) => state.openSheet);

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
    Haptics.selectionAsync();
    router.push('/settings/delete-account' as any);
  }, [router]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <SettingsSubpageHeader title="Privacy" onBack={handleBack} />

      <View className="flex-1">

        <ResponsiveScreen maxWidth={720}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 48 }}
          >
          <Text style={{ ...TYPE.body, color: COLORS.textWeak }}>
            Memento AI believes in transparent data practices. Learn how your information is protected when using our products, and visit our{' '}
            <Text
              onPress={() => openLegalUrl(PRIVACY_URL)}
              style={{ ...TYPE.body, color: COLORS.brand }}
            >
              Privacy Policy
            </Text>
            {' '}and{' '}
            <Text
              onPress={() => openLegalUrl(TERMS_URL)}
              style={{ ...TYPE.body, color: COLORS.brand }}
            >
              Terms
            </Text>
            {' '}pages for more details.
          </Text>

          <View className="mt-6 rounded-[24px] bg-settings-card p-5">
            <View className="flex-row items-center gap-3">
              <View className="size-9 items-center justify-center rounded-full bg-success/10">
                <UiShieldTick size={20} color={COLORS.success} strokeWidth={2.2} />
              </View>
              <Text className="flex-1" style={{ ...TYPE.body, color: COLORS.textStrong }}>
                How we protect your information
              </Text>
            </View>
            <Text className="mt-3.5" style={{ ...TYPE.bodySmall, color: COLORS.textWeak, lineHeight: 20 }}>
              Memento AI employs industry-standard security measures to protect your data.
            </Text>
            <View className="mt-4 gap-2.5 pl-1">
              <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, lineHeight: 20 }}>
                •  Memento AI encrypts your information and shared data in transit and at rest.
              </Text>
              <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, lineHeight: 20 }}>
                •  You control your conversations and data, and can change your sharing preferences at any time.
              </Text>
              <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, lineHeight: 20 }}>
                •  Memento AI deletes your account data when requested, subject to legal and safety obligations.
              </Text>
              <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak, lineHeight: 20 }}>
                •  Memento AI doesn’t sell your personal data to third parties.
              </Text>
            </View>
          </View>

          <View className="mt-6 rounded-[24px] bg-settings-card p-5">
            <Text className="mb-2" style={{ ...TYPE.body, color: COLORS.textStrong }}>
              Privacy Settings
            </Text>
            <TouchableOpacity
              onPress={() => {
                void Haptics.selectionAsync();
                openSheet('export-archive');
              }}
              activeOpacity={0.76}
              className="min-h-[64px] flex-row items-center justify-between gap-4"
            >
              <Text className="flex-1" style={{ ...TYPE.body, color: COLORS.textStrong }}>
                Export your archive
              </Text>
              <View className="h-8 items-center justify-center rounded-full bg-brand/10 px-3.5">
                <Text style={{ ...TYPE.metadata, color: COLORS.brand }}>
                  Export
                </Text>
              </View>
            </TouchableOpacity>
            <View className="h-px bg-stroke-weaker" />
            <View className="min-h-[64px] flex-row items-center justify-between gap-4">
              <Text className="flex-1" style={{ ...TYPE.body, color: COLORS.textStrong }}>
                Delete your account
              </Text>
              <Button
                variant="secondary"
                rounded="full"
                iconOnly
                onPress={requestDeletion}
                accessibilityLabel="Delete account"
                style={{ height: 40, minHeight: 40, paddingHorizontal: 16 }}
              >
                <Text style={{ ...TYPE.buttonSmall, color: COLORS.error }}>
                  Delete account
                </Text>
              </Button>
            </View>
          </View>
        </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}
