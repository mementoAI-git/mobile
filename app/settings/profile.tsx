import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useCallback } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import dayjs from 'dayjs';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import Copy from 'lucide-react-native/icons/copy';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useToast } from '@/components/ui/Toast';
import { Button, ResponsiveScreen } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { ProfilePhotoPicker } from '@/components/settings/ProfilePhotoPicker';
import { TYPE } from '@/constants/typography';
import { COLORS } from '@/constants/tokens';
import { useProfile } from '@/hooks/queries/use-profile';
import { useUserContext } from '@/hooks/queries/use-persona';
import { useUiStore } from '@/store';


const DETAILS = [
  { key: 'email', label: 'Email address' },
  { key: 'nickname', label: 'Display name (Nickname)' },
  { key: 'first_name', label: 'First Name' },
  { key: 'last_name', label: 'Last Name' },
  { key: 'dob', label: 'Birthday' },
  { key: 'phone_number', label: 'Phone' },
  { key: 'country', label: 'Country' },
  { key: 'location', label: 'City/Location' },
] as const;

/** Only a saved email gets a copy button. */
function canCopy(key: (typeof DETAILS)[number]['key'], isPlaceholder: boolean) {
  return key === 'email' && !isPlaceholder;
}

function formatAboutMe(desc?: string | null): string {
  const trimmed = desc?.trim();
  if (!trimmed) return 'Add a few words about yourself.';
  if (/^(.)\1+$/i.test(trimmed) || trimmed.length < 3) {
    return 'Add a few words about yourself.';
  }
  return trimmed;
}

export default function PersonalInfoScreen() {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const router = useRouter();
  const { data: profile } = useProfile();
  const { data: userContext } = useUserContext();
  const openSheet = useUiStore((state) => state.openSheet);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  // Edit profile is a native sheet (formSheet route), not an app sheet.
  const handleEdit = useCallback(() => {
    Haptics.selectionAsync();
    router.push('/settings/edit-profile');
  }, [router]);

  const handleEditAboutMe = useCallback(() => {
    openSheet('edit-about-me');
  }, [openSheet]);

  const { toast } = useToast();
  const handleCopy = useCallback(async (value: string) => {
    Haptics.selectionAsync();
    try {
      await Clipboard.setStringAsync(value);
      toast('Email copied', 'success');
    } catch {
      toast('We couldn’t copy your email. Please try again.', 'error');
    }
  }, [toast]);

  const rawBio = profile?.context?.self_description ?? userContext?.self_description;
  const aboutMeText = formatAboutMe(rawBio);

  const getValue = useCallback((key: (typeof DETAILS)[number]['key']) => {
    const value = profile?.[key];
    if (key === 'dob' && value) {
      const parsed = dayjs(value);
      return parsed.isValid() ? parsed.format('DD/MM/YYYY') : String(value);
    }
    return String(value || 'Not added yet');
  }, [profile]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <SettingsSubpageHeader title="Profile" onBack={handleBack} />

      <View className="flex-1">

        <ResponsiveScreen maxWidth={720}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* Tap the photo to change it. */}
          <View style={styles.photo}>
            <ProfilePhotoPicker size={100} />
          </View>

          <View style={styles.sectionHeader}>
            <Text style={{ ...TYPE.body, color: COLORS.textStrong }}>About me</Text>
            <Button
              variant="secondary"
              size="sm"
              rounded="full"
              className="h-10 px-4"
              onPress={handleEditAboutMe}
              accessibilityLabel="Edit About me"
            >
              Edit
            </Button>
          </View>

          <View style={styles.aboutCard}>
            <Text style={{ ...TYPE.body, color: COLORS.textWeak, lineHeight: 22 }}>
              {aboutMeText}
            </Text>
          </View>

          <View style={[styles.sectionHeader, { marginTop: 20 }]}>
            <Text style={{ ...TYPE.body, color: COLORS.textStrong }}>Profile details</Text>
            <Button
              variant="secondary"
              size="sm"
              rounded="full"
              className="h-10 px-4"
              onPress={handleEdit}
            >
              Edit Profile
            </Button>
          </View>

          <View style={styles.card}>
            {DETAILS.map((detail, index) => {
              const value = getValue(detail.key);
              const isPlaceholder = value === 'Not added yet';
              return (
                <View key={detail.key}>
                  {index > 0 && (
                    <View
                      style={{
                        height: 1,
                        backgroundColor: COLORS.strokeWeaker,
                        marginHorizontal: 20,
                      }}
                    />
                  )}
                  <View style={{ paddingLeft: 20, paddingRight: canCopy(detail.key, isPlaceholder) ? 8 : 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                      <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }}>{detail.label}</Text>
                      <Text
                        style={[
                          TYPE.body,
                          { color: isPlaceholder ? COLORS.textMuted : COLORS.textStrong },
                        ]}
                      >
                        {value}
                      </Text>
                    </View>
                    {canCopy(detail.key, isPlaceholder) ? (
                      <TouchableOpacity
                        onPress={() => handleCopy(value)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel="Copy email address"
                        style={styles.copyButton}
                      >
                        <Copy size={18} color={COLORS.textBase} strokeWidth={1.8} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  // 44px tap target for the email copy button.
  copyButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 16, paddingBottom: 48 },
  photo: { alignItems: 'flex-start', marginBottom: 24 },
  // Taller than one line, so About me reads as room to write.
  aboutCard: {
    minHeight: 100,
    borderRadius: 24,
    padding: 20,
    backgroundColor: COLORS.settingsCard,
  },
  sectionHeader: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: COLORS.settingsCard,
    borderRadius: 24,
    overflow: 'hidden',
  },
});
