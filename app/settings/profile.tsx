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
import * as Haptics from '@/lib/haptics';
import * as Clipboard from 'expo-clipboard';
import Copy from 'lucide-react-native/icons/copy';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { useToast } from '@/components/ui/Toast';
import { ResponsiveScreen } from '@/components/ui';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { ProfilePhotoPicker } from '@/components/settings/ProfilePhotoPicker';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import type { EditProfileFocus } from '@/components/settings/EditProfileForm';
import { TYPE } from '@/constants/typography';
import { useProfile } from '@/hooks/queries/use-profile';
import { useUserContext } from '@/hooks/queries/use-persona';
import { useUiStore } from '@/store';


function formatAboutMe(desc?: string | null): string | null {
  const trimmed = desc?.trim();
  if (!trimmed || trimmed.length < 3 || /^(.)\1+$/i.test(trimmed)) return null;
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

  // Edit profile is a native sheet (formSheet route), not an app sheet. It opens on the tapped field.
  const handleEdit = useCallback((focus: EditProfileFocus) => {
    Haptics.selectionAsync();
    router.push({ pathname: '/settings/edit-profile', params: { focus } });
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

  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
  const email = profile?.email?.trim() ?? '';
  const dob = profile?.dob ? dayjs(profile.dob) : null;
  const add = (value?: string | null, empty = 'Add') => value?.trim() || empty;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <SettingsSubpageHeader title="Profile" onBack={handleBack} />

      <View className="flex-1">
        <ResponsiveScreen maxWidth={720}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Tap the photo to change it. */}
            <View style={styles.header}>
              <ProfilePhotoPicker size={88} />
              <View style={{ alignItems: 'center', gap: 2 }}>
                <Text style={{ ...TYPE.label, color: COLORS.textStrong }} numberOfLines={1}>
                  {fullName || 'Your name'}
                </Text>
                {email ? (
                  <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }} numberOfLines={1}>{email}</Text>
                ) : null}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleEditAboutMe}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit About me"
              style={styles.aboutCard}
            >
              <View style={styles.aboutHeader}>
                <Text style={{ ...TYPE.bodySmall, color: COLORS.textWeak }}>About me</Text>
                <Text style={{ ...TYPE.body, color: COLORS.brand }}>Edit</Text>
              </View>
              <Text
                numberOfLines={4}
                style={{ ...TYPE.body, color: aboutMeText ? COLORS.textStrong : COLORS.textMuted }}
              >
                {aboutMeText ?? 'Write a little about yourself, in your own words.'}
              </Text>
            </TouchableOpacity>

            <SettingsListGroup accessibilityLabel="Personal details">
              <SettingsListRow label="Name" value={add(fullName, 'Add your name')} onPress={() => handleEdit('name')} />
              <SettingsListRow label="Display name" value={add(profile?.nickname)} onPress={() => handleEdit('nickname')} />
              <SettingsListRow
                label="Birthday"
                value={dob?.isValid() ? dob.format('D MMMM YYYY') : 'Add'}
                onPress={() => handleEdit('birthday')}
              />
            </SettingsListGroup>

            <SettingsListGroup accessibilityLabel="Contact">
              <SettingsListRow
                label="Email"
                value={email}
                trailing={email ? (
                  <TouchableOpacity
                    onPress={() => handleCopy(email)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Copy email address"
                    style={styles.copyButton}
                  >
                    <Copy size={16} color={COLORS.textMuted} strokeWidth={1.8} />
                  </TouchableOpacity>
                ) : null}
              />
              <SettingsListRow label="Phone" value={add(profile?.phone_number)} onPress={() => handleEdit('phone')} />
            </SettingsListGroup>

            <SettingsListGroup accessibilityLabel="Location">
              <SettingsListRow label="Country" value={add(profile?.country, 'Choose')} onPress={() => handleEdit('country')} />
              <SettingsListRow label="City" value={add(profile?.location, 'Add your city')} onPress={() => handleEdit('location')} />
            </SettingsListGroup>
          </ScrollView>
        </ResponsiveScreen>
      </View>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingTop: 16, paddingBottom: 48, gap: 24 },
  header: { alignItems: 'center', gap: 12 },
  // 44px tap target for the email copy button.
  copyButton: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  aboutCard: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 6,
    backgroundColor: COLORS.fillWeak,
  },
  aboutHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
