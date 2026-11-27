import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { TouchableOpacity } from '@/components/ui/Touchable';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { COMPACT_CARD, COMPACT_CARD_BORDER } from '@/components/settings/compact-card-layout';
import { isOnboardingComplete, openOnboarding } from '@/features/onboarding/onboarding-resume';
import { useThemeStyles } from '@/hooks/use-theme-colors';
import { useUserStore } from '@/store';

/**
 * A standing prompt in Settings to finish onboarding. It has no dismiss
 * button; it only goes away once onboarding is completed. Mirrors web
 * `OnboardingReminderCard` (`.insights-card.insights-onboarding`): one compact
 * row with short copy and a small "Start" pill.
 */
export function OnboardingReminderCard() {
  const user = useUserStore((s) => s.user);
  const router = useRouter();
  const styles = useThemeStyles(createStyles);
  const open = useCallback(() => {
    void Haptics.selectionAsync();
    openOnboarding(router);
  }, [router]);
  if (!user || isOnboardingComplete(user)) return null;
  return (
    <View style={styles.card} accessibilityLabel="Finish onboarding">
      <View style={styles.copy}>
        <Text style={styles.title}>Finish setting up Memento</Text>
        {/* One line, like the Pro card's status line, so both cards stay the same height. */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.body}>A few quick questions so Memento fits you.</Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Complete onboarding"
        onPress={open}
        activeOpacity={0.8}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={COMPACT_CARD.action}
      >
        {/* Web: color-mix(text-neutral-strong 16%). */}
        <View style={styles.actionFill} />
        <Text style={styles.actionText}>Start</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  // Same size as the Settings Pro card, including a clear border where its gradient one is.
  card: {
    ...COMPACT_CARD.row,
    borderRadius: COMPACT_CARD.radius,
    borderWidth: COMPACT_CARD_BORDER,
    borderColor: 'transparent',
    backgroundColor: colors.fillWeak,
  },
  // No gap: two 20px lines match the Pro card's title and status line height.
  copy: { flex: 1, minWidth: 0 },
  title: { ...TYPE.rowTitle, color: colors.textStrong },
  body: { ...TYPE.bodySmall, color: colors.textBase },
  actionFill: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: colors.textStrong,
    opacity: 0.16,
  },
  actionText: { ...TYPE.buttonSmall, color: colors.textStrong },
});
