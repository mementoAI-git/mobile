import type { ThemeColors } from '@/constants/tokens';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { hs, responsiveSpace, vs } from '@/constants/responsive';

import { COLORS, PLAN_FREE_GRADIENT } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import {
  getBillingTierPresentation,
} from '@/features/settings/billing-presentation';
import type { SubscriptionSummary } from '@/features/settings/billing-adapters';
import { COMPACT_CARD, COMPACT_CARD_BORDER } from '@/components/settings/compact-card-layout';

interface PlanSummaryBannerProps {
  isProOrAbove: boolean;
  subscriptionKnown: boolean;
  onPress: () => void;
  loading?: boolean;
  tier?: SubscriptionSummary['tier'];
  status?: SubscriptionSummary['status'];
  cancelAtPeriodEnd?: boolean;
  provider?: SubscriptionSummary['provider'];
  /** "Renews Dec 7, 2026", "Trial ends …" or "Access until …", beside Manage plan (web). */
  periodLabel?: string | null;
  /** One-row card for the Settings hub: title, status line and the action pill. Billing keeps the full card. */
  compact?: boolean;
}

function statusBadgeLabel(
  presentationStatus: string | null,
  status?: SubscriptionSummary['status'],
  cancelAtPeriodEnd?: boolean,
) {
  if (cancelAtPeriodEnd) return 'Cancels at period end';
  if (status === 'trialing') return 'Trial';
  if (status === 'past_due') return 'Past due';
  if (status === 'paused') return 'Paused';
  if (status === 'cancelled') return 'Cancelled';
  return presentationStatus;
}

export const PlanSummaryBanner = React.memo(function PlanSummaryBanner({
  isProOrAbove,
  subscriptionKnown,
  onPress,
  loading = false,
  tier,
  status,
  cancelAtPeriodEnd,
  provider,
  periodLabel,
  compact = false,
}: PlanSummaryBannerProps) {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const resolvedTier = tier ?? (isProOrAbove ? 'pro' : 'free');
  const presentation = getBillingTierPresentation(resolvedTier);
  const badge = statusBadgeLabel(presentation.statusLabel, status, cancelAtPeriodEnd);

  if (compact) {
    const isPaid = presentation.variant === 'paid';
    return (
      <Animated.View entering={FadeInDown.delay(80).duration(500)}>
        {/* The plan gradient is only the border; inside, the card is the same weak fill as the cards around it. */}
        <LinearGradient
          colors={PLAN_FREE_GRADIENT.colors}
          locations={PLAN_FREE_GRADIENT.locations}
          start={PLAN_FREE_GRADIENT.start}
          end={PLAN_FREE_GRADIENT.end}
          style={styles.compactBorder}
        >
          <View style={styles.compactSurface}>
            <View style={styles.compactFill} />
            <View style={COMPACT_CARD.row}>
              <View style={styles.compactCopy}>
                <Text numberOfLines={1} style={styles.compactTitle}>{presentation.title}</Text>
                {isPaid && badge ? (
                  <View style={styles.compactStatus}>
                    <View style={styles.compactDot} />
                    <Text numberOfLines={1} style={styles.compactStatusText}>{badge}</Text>
                  </View>
                ) : null}
              </View>
              {/* Glass on iOS 26 with web's 16% ink wash on top; the flat wash elsewhere. */}
              <Button
                variant="secondary"
                rounded="full"
                iconOnly
                accessibilityLabel={presentation.actionLabel}
                onPress={onPress}
                disabled={loading}
                hitSlop={{ top: 6, bottom: 6 }}
                className="bg-transparent"
                style={[COMPACT_CARD.action, { minHeight: 0 }]}
              >
                <View style={styles.compactActionFill} />
                <Text style={styles.compactActionText}>{presentation.actionLabel}</Text>
              </Button>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>
    );
  }

  if (presentation.variant === 'paid') {
    return (
      <Animated.View entering={FadeInDown.delay(80).duration(500)}>
        <LinearGradient
          colors={PLAN_FREE_GRADIENT.colors}
          locations={PLAN_FREE_GRADIENT.locations}
          start={PLAN_FREE_GRADIENT.start}
          end={PLAN_FREE_GRADIENT.end}
          style={{
            borderRadius: 20,
            padding: 20,
            overflow: 'hidden',
          }}
        >
          {/* Top row: Title + Active Badge */}
          <View style={styles.topRow}>
            <Text
              style={styles.title}
            >
              {presentation.title}
            </Text>
            <View
              style={[styles.badge, styles.paidBadge]}
            >
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.shadow }} />
              <Text style={[styles.badgeText, { color: COLORS.shadow }]}>
                {badge}
              </Text>
            </View>
          </View>

          {/* Subtitle */}
          <Text
            style={{
              ...TYPE.bodySmall,
              color: 'rgba(255, 255, 255, 0.92)',
              marginTop: 8,
              maxWidth: 320,
            }}
          >
            {provider === 'apple'
              ? 'Billed via Apple App Store. Manage your subscription in your Apple ID settings.'
              : provider === 'google'
              ? 'Billed via Google Play. Manage your subscription in Google Play.'
              : presentation.subtitle}
          </Text>

          {/* Bottom row: Manage plan button, then the renewal date */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <Button
            variant="secondary"
            rounded="full"
            iconOnly
            accessibilityLabel={presentation.actionLabel}
            onPress={onPress}
            disabled={loading}
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.28)',
              minHeight: 0,
              paddingHorizontal: 16,
              paddingVertical: 8,
              alignSelf: 'flex-start',
            }}
          >
            <Text style={{ ...TYPE.buttonSmall, color: COLORS.textInverse }}>
              {presentation.actionLabel}
            </Text>
          </Button>
          {periodLabel ? (
            <Text style={{ ...TYPE.metadata, color: COLORS.textInverse }}>{periodLabel}</Text>
          ) : null}
          </View>
        </LinearGradient>
      </Animated.View>
    );
  }

  // Free Tier Banner
  return (
    <Animated.View entering={FadeInDown.delay(80).duration(500)}>
      <LinearGradient
        colors={PLAN_FREE_GRADIENT.colors}
        locations={PLAN_FREE_GRADIENT.locations}
        start={PLAN_FREE_GRADIENT.start}
        end={PLAN_FREE_GRADIENT.end}
        style={{
          borderRadius: 20,
          padding: 20,
          overflow: 'hidden',
          justifyContent: 'center',
        }}
      >
        {/* Top row: Title + Upgrade pill */}
        <View style={styles.topRow}>
          <Text
            style={styles.title}
          >
            {presentation.title}
          </Text>
          <Button
            variant="secondary"
            rounded="full"
            iconOnly
            accessibilityLabel="Upgrade"
            onPress={onPress}
            disabled={loading}
            style={[styles.badge, styles.upgradeBadge]}
          >
            <Text style={[styles.badgeText, { color: COLORS.textInverse }]}>
              {presentation.actionLabel}
            </Text>
          </Button>
        </View>

        {/* Subtitle */}
        <Text
          style={{
            ...TYPE.bodySmall,
            color: 'rgba(255, 255, 255, 0.92)',
            marginTop: 8,
            maxWidth: 320,
          }}
        >
          {presentation.subtitle}
        </Text>
      </LinearGradient>
    </Animated.View>
  );
});

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    ...TYPE.uiTitle,
    color: COLORS.textInverse,
    flex: 1,
    minWidth: 0,
    marginRight: hs(10),
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    maxWidth: '44%',
    gap: responsiveSpace(4),
    borderRadius: 999,
    paddingHorizontal: hs(10),
  },
  paidBadge: {
    backgroundColor: COLORS.textInverse,
    paddingVertical: vs(4),
  },
  upgradeBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    minHeight: 44,
  },
  badgeText: {
    ...TYPE.eyebrow,
    flexShrink: 1,
  },
  compactBorder: {
    borderRadius: COMPACT_CARD.radius,
    padding: COMPACT_CARD_BORDER,
  },
  // Opaque page colour under the weak fill, so the gradient doesn't show through the middle.
  compactSurface: {
    borderRadius: COMPACT_CARD.radius - COMPACT_CARD_BORDER,
    overflow: 'hidden',
    backgroundColor: COLORS.canvas,
  },
  compactFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.fillWeak,
  },
  compactCopy: {
    flex: 1,
    minWidth: 0,
    gap: vs(2),
  },
  compactTitle: {
    ...TYPE.button,
    color: COLORS.textStrong,
  },
  compactStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpace(6),
  },
  compactDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.brand,
  },
  compactStatusText: {
    ...TYPE.metadata,
    color: COLORS.textBase,
  },
  // Same pill as the onboarding card's Start: ink at 16%.
  compactActionFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: COLORS.textStrong,
    opacity: 0.16,
  },
  compactActionText: {
    ...TYPE.buttonSmall,
    color: COLORS.textStrong,
  },
});
