import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { SubscriptionSummary } from '@/features/settings/billing-adapters';
import { planStatusLine } from '@/features/billing/plan-state';
import { useThemeStyles } from '@/hooks/use-theme-colors';

/**
 * The paid plan card from web `features/insights/plan-summary-card.tsx`: a neutral card
 * with the plan as a wordmark ("memento. pro"), its renewal date underneath and a
 * "Manage plan" pill on the right.
 */
export const ProPlanCard = React.memo(function ProPlanCard({
  tier,
  status,
  periodLabel,
  onManage,
}: {
  tier?: SubscriptionSummary['tier'];
  status?: SubscriptionSummary['status'];
  periodLabel?: string | null;
  onManage: () => void;
}) {
  const styles = useThemeStyles(createStyles);
  const plan = tier === 'legacy' ? 'legacy' : 'pro';
  const line = planStatusLine(status, periodLabel);

  return (
    <Animated.View entering={FadeInDown.delay(80).duration(500)} style={styles.card}>
      <View
        accessible
        accessibilityLabel={`Your plan: Memento ${plan === 'legacy' ? 'Legacy' : 'Pro'}${line ? `. ${line}` : ''}`}
        style={styles.words}
      >
        <Logo> <Text style={styles.plan}>{plan}</Text></Logo>
        {line ? <Text style={styles.line}>{line}</Text> : null}
      </View>
      <Button
        variant="secondary"
        rounded="full"
        iconOnly
        accessibilityLabel="Manage plan"
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        onPress={onManage}
        style={styles.action}
      >
        <Text style={styles.actionText}>Manage plan</Text>
      </Button>
    </Animated.View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 88,
    borderRadius: 20,
    padding: 20,
    backgroundColor: colors.fillWeak,
  },
  words: { flex: 1, minWidth: 0, gap: 2 },
  plan: { ...TYPE.wordmarkAccent, color: colors.textWeak },
  line: { ...TYPE.bodySmall, color: colors.textBase },
  // Web .insights-plan-action: a neutral pill (text-neutral-strong at 16%).
  action: {
    flexShrink: 0,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 0,
    backgroundColor: colors.strokeWeak,
  },
  actionText: { ...TYPE.buttonSmall, color: colors.textStrong },
});
