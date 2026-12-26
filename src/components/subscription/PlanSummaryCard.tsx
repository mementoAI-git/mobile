import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { SubscriptionSummary } from '@/features/settings/billing-adapters';
import { planStatusLabel } from '@/features/settings/billing-presentation';
import * as Haptics from '@/lib/haptics';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';

/**
 * Settings' plan card, as web `features/insights/plan-summary-card.tsx`: the plan as a
 * wordmark with its button ("Manage plan", or "Upgrade" on free), then a "Usage and plan"
 * row into Billing with the plan's status.
 */
export const PlanSummaryCard = React.memo(function PlanSummaryCard({
  summary,
  onPlanAction,
  onUsage,
}: {
  summary?: SubscriptionSummary | null;
  /** Manage plan (paid) or Upgrade (free). */
  onPlanAction: () => void;
  /** Opens Billing. */
  onUsage: () => void;
}) {
  const colors = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const isFree = summary?.tier === 'free';
  const plan = summary ? (summary.tier === 'free' || summary.tier === 'legacy' ? summary.tier : 'pro') : null;
  const status = summary && !isFree ? planStatusLabel(summary) : null;
  const openUsage = useCallback(() => {
    Haptics.selectionAsync();
    onUsage();
  }, [onUsage]);

  return (
    <Animated.View entering={FadeInDown.delay(80).duration(500)} style={styles.card} accessibilityLabel="Your plan">
      <View style={styles.top}>
        <View style={styles.words}>
          <Logo>{plan ? <Text style={styles.plan}> {plan}</Text> : null}</Logo>
        </View>
        {summary ? (
          <Button
            variant="secondary"
            rounded="full"
            iconOnly
            accessibilityLabel={isFree ? 'Upgrade' : 'Manage plan'}
            hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            onPress={onPlanAction}
            style={styles.action}
          >
            <Text style={styles.actionText}>{isFree ? 'Upgrade' : 'Manage plan'}</Text>
          </Button>
        ) : null}
      </View>
      <TouchableOpacity
        onPress={openUsage}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={status ? `Usage and plan, ${status}` : 'Usage and plan'}
        style={styles.row}
      >
        <View style={styles.divider} />
        <Text numberOfLines={1} style={styles.rowLabel}>Usage and plan</Text>
        {status ? <Text style={styles.rowStatus}>{status}</Text> : null}
        <ChevronRight size={20} color={colors.textWeak} strokeWidth={1.75} />
      </TouchableOpacity>
    </Animated.View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  // Web .plan-card: one neutral card, 24pt corners.
  card: { overflow: 'hidden', borderRadius: 24, backgroundColor: colors.fillWeak },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 88,
    paddingVertical: 20,
    paddingLeft: 24,
    paddingRight: 20,
  },
  words: { flex: 1, minWidth: 0 },
  plan: { ...TYPE.wordmarkAccent, color: colors.textWeak },
  action: { flexShrink: 0, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 0 },
  actionText: { ...TYPE.buttonSmall, color: colors.textStrong },
  // Web .plan-card-row, with its hairline inset like the trays below.
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingLeft: 24, paddingRight: 20 },
  divider: { position: 'absolute', top: 0, left: 24, right: 20, height: StyleSheet.hairlineWidth, backgroundColor: colors.strokeWeak },
  rowLabel: { ...TYPE.bodyStrong, flex: 1, minWidth: 0, color: colors.textStrong },
  rowStatus: { ...TYPE.bodySmall, color: colors.textWeak },
});
