import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useCallback, useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabBarPillTop } from '@/components/TabBar';
import { useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import * as Clipboard from 'expo-clipboard';
import { useToast } from '@/components/ui/Toast';
import { appVersionDetails, appVersionLabel } from '@/features/app-info/app-version';
import { currentAppVersion } from '@/features/app-info/current-app-version';
import { Avatar, ResponsiveScreen } from '@/components/ui';
import { useUiStore } from '@/store';
import CreditCard from 'lucide-react-native/icons/credit-card';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import LogOut from 'lucide-react-native/icons/log-out';
import MessageSquare from 'lucide-react-native/icons/message-square';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import UserRound from 'lucide-react-native/icons/user-round';
import UsersRound from 'lucide-react-native/icons/users-round';
import { SettingsGroupedList, SettingsHubRow } from '@/components/settings/SettingsHubRow';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { SettingsQuickActions } from '@/components/settings/SettingsQuickActions';
import { ProPlanCard } from '@/components/subscription/ProPlanCard';
import { planPeriodLabel } from '@/features/billing/plan-state';
import { PlanSummaryBanner } from '@/components/subscription/PlanSummaryBanner';
import { OnboardingReminderCard } from '@/components/onboarding/OnboardingReminderCard';
import { useSubscription } from '@/hooks/queries/use-subscription';
import { TYPE } from '@/constants/typography';
import { COLORS, FONTS } from '@/constants/tokens';
import { useProfileSettingsLogic } from '@/hooks/use-profile-settings-logic';
import { useVoiceScroll } from '@/features/voice-control/hooks';
import Animated from 'react-native-reanimated';
import { useVoiceCall } from '@/hooks/use-voice-call';


export default function SettingsIndex() {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const {
    profile,
    isPending,
    handleLogout,
    openSheet,
  } = useProfileSettingsLogic();
  const {
    isProOrAbove,
    summary,
  } = useSubscription();
  const router = useRouter();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  // Same name and joined-date rules as web settings-profile-header.tsx.
  const rawDisplayName = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim();
  const displayName = rawDisplayName || profile?.nickname?.trim() || 'Your name';
  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : null;

  // Lets voice scroll this screen ("scroll down", "go to the top").
  const voiceScrollRef = useVoiceScroll<Animated.ScrollView>();
  const push = useCallback((href: string) => {
    router.push(href as never);
  }, [router]);

  // Version, build and running update, so testers and support can tell
  // exactly which code is on the device.
  const versionInfo = useMemo(() => currentAppVersion(), []);
  const versionLabel = appVersionLabel(versionInfo);
  const handleCopyVersion = useCallback(async () => {
    Haptics.selectionAsync();
    try {
      await Clipboard.setStringAsync(appVersionDetails(versionInfo));
      toast('Version details copied', 'success');
    } catch {
      toast('We couldn’t copy the version details. Please try again.', 'error');
    }
  }, [toast, versionInfo]);

  // Voice starts a conversation, like Talk on Overview; Search opens the story search.
  const { openCall: handleVoice } = useVoiceCall();
  const handleInsights = useCallback(() => router.push('/insights'), [router]);
  const handleSearch = useCallback(() => openSheet('search-memory'), [openSheet]);

  const handleManagePlan = useCallback(() => {
    Haptics.selectionAsync();
    router.push('/pricing');
  }, [router]);


  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <SettingsSubpageHeader title="Settings" />
      <ResponsiveScreen maxWidth={720}>

        <Animated.ScrollView
          ref={voiceScrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: tabBarPillTop(insets.bottom) + TAB_BAR_FADE_CLEARANCE }]}
        >
        {/* Centred profile, like WhatsApp: big photo, name, joined date. The email lives on Profile. */}
        <TouchableOpacity
          onPress={() => {
            void Haptics.selectionAsync();
            push('/settings/profile');
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`${displayName}, profile`}
          style={styles.profile}
        >
          <Avatar
            uri={profile?.picture_url || profile?.picture}
            userId={profile?._id} seed={profile?.email}
            name={rawDisplayName || undefined}
            size="xl"
            className="h-32 w-32 border-0"
          />
          <Text numberOfLines={1} style={[TYPE.dashboardTitle, styles.profileName]}>{displayName}</Text>
          {memberSince ? (
            <Text style={[TYPE.bodySmall, styles.profileMetaText]}>Joined {memberSince}</Text>
          ) : null}
        </TouchableOpacity>

        <View style={styles.quickActions}>
          <SettingsQuickActions onVoice={handleVoice} onInsights={handleInsights} onSearch={handleSearch} />
        </View>

        <View style={styles.topCards}>
          {/* The same cards as Billing: the plan's name for paid plans, the upgrade banner for free. */}
          {isProOrAbove ? (
            <ProPlanCard
              tier={summary?.tier}
              status={summary?.status}
              periodLabel={planPeriodLabel(summary)}
              onManage={handleManagePlan}
            />
          ) : (
            <PlanSummaryBanner compact onPress={handleManagePlan} />
          )}

          <OnboardingReminderCard />
        </View>

        {/* Labels and icons match web settings-hub.tsx. Related pages share a tray, WhatsApp style. */}
        <View style={styles.groups}>
          <SettingsGroupedList>
            <SettingsHubRow
              label="Profile"
              icon={<UserRound size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/profile')}
            />
            <SettingsHubRow
              label="Security"
              icon={<LockKeyhole size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/account')}
            />
            <SettingsHubRow
              label="People & Groups"
              icon={<UsersRound size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/beneficiaries')}
            />
            <SettingsHubRow
              label="Privacy & Account"
              icon={<ShieldCheck size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/privacy')}
            />
            <SettingsHubRow
              label="Billing"
              icon={<CreditCard size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/billing')}
            />
          </SettingsGroupedList>

          <SettingsGroupedList>
            <SettingsHubRow
              label="Preferences"
              icon={<SlidersHorizontal size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/preferences')}
            />
          </SettingsGroupedList>

          <SettingsGroupedList>
            <SettingsHubRow
              label="Send Feedback"
              icon={<MessageSquare size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => push('/settings/feedback')}
              showChevron={false}
            />
            <SettingsHubRow
              label={isPending ? 'Logging out…' : 'Logout'}
              icon={<LogOut size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
              onPress={() => openSheet('security-confirmation', {
                kind: 'logout-current-device',
                onConfirm: handleLogout,
              })}
              disabled={isPending}
              showChevron={false}
            />
          </SettingsGroupedList>
        </View>

        <TouchableOpacity
          onPress={handleCopyVersion}
          accessibilityRole="button"
          accessibilityLabel={`${versionLabel}. Copy version details`}
          style={styles.versionButton}
        >
          <Text style={styles.version}>{versionLabel}</Text>
        </TouchableOpacity>

      </Animated.ScrollView>
      </ResponsiveScreen>

    </SafeAreaView>
  );
}

// The floating tab bar sits over this screen; its frosted fade rises 32px
// above the pill, so the last rows scroll clear of both.
const TAB_BAR_FADE_CLEARANCE = 48;

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingTop: 16 },
  profile: { alignItems: 'center', gap: 4 },
  profileName: { color: COLORS.textStrong, marginTop: 12, textAlign: 'center' },
  profileMetaText: { color: COLORS.textBase, textAlign: 'center' },
  // Voice, Insights and Search are about you, so they sit close under your name (16px);
  // every section after that is 24px apart, the same as between the trays.
  quickActions: { marginTop: 16, marginBottom: 24 },
  // The plan and onboarding cards stack 16px apart, then 24px to the trays.
  topCards: { gap: 16, marginBottom: 24 },
  // Trays sit 24px apart.
  groups: { gap: 24 },
  // 44px tap target around the one-line version label.
  versionButton: { marginTop: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  version: {
    color: COLORS.textWeak,
    ...TYPE.metadata,
    textAlign: 'center',
  },
});
