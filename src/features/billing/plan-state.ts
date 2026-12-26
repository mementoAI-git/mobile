/**
 * Every button, label and message on the plans page, for each subscription
 * state. Ported from web `src/features/pricing/plan-state.ts`, plus App Store and
 * Google Play billing, which are changed and cancelled in the store rather than
 * through the web billing portal. Keep the two in step.
 */
import dayjs from 'dayjs';
import type { SubscriptionSummary } from '@/features/settings/billing-adapters';

export type BillingInterval = 'monthly' | 'annual';
/** checkout: buy Pro. manage: the store's subscription settings, or the web billing portal. */
export type ProAction = 'checkout' | 'manage' | null;
/** "hidden" is for accounts with no billing period, where a selection would misstate it. */
export type IntervalControl = 'enabled' | 'disabled' | 'hidden';
/** Auto-renew is off: resume runs here for web billing; store billing opens the store's settings. */
export type CancelRowAction = 'resume' | 'store';

export interface PlanState {
  interval: BillingInterval;
  intervalControl: IntervalControl;
  pro: { label: string; action: ProAction };
  /**
   * The Free card's button. On any Pro plan it can be tapped: it cancels Pro, or, when there
   * is nothing to cancel here (`blockedReason`), says why.
   */
  free: { label: string; canDowngrade: boolean; blockedReason?: string };
  cancelRow: { title: string; body: string; action: CancelRowAction; buttonLabel: string } | null;
  note: string | null;
}

export interface PlanStateInput {
  summary: SubscriptionSummary | null | undefined;
  loading: boolean;
  error: unknown;
  selectedInterval: BillingInterval | null;
  /** The store (or web checkout) can sell Pro right now. */
  canCheckout: boolean;
  upgradeLabel?: string;
  /** "App Store" or "Google Play", for store billing copy. */
  storeName?: string;
  now?: Date;
}

const isStoreBilled = (summary: SubscriptionSummary) =>
  summary.provider === 'apple' || summary.provider === 'google';

export function billingProviderName(provider: SubscriptionSummary['provider']) {
  if (provider === 'apple') return 'App Store';
  if (provider === 'google') return 'Google Play';
  return 'the web';
}

/**
 * Billing's payment-details copy for a store purchase. A subscription follows
 * the account, so it can be shown on the other platform's device: an iPhone
 * can't open Google Play, and Android can't open the App Store at all.
 */
export function storePaymentCopy(
  provider: 'apple' | 'google',
  os: string,
): { body: string; buttonLabel: string | null } {
  const name = billingProviderName(provider);
  const sameStore = (provider === 'apple' && os === 'ios') || (provider === 'google' && os !== 'ios');
  if (sameStore) {
    const place = provider === 'apple' ? 'the App Store' : name;
    return { body: `Your payment details are managed in ${place}.`, buttonLabel: `Open ${name}` };
  }
  if (provider === 'google') {
    return {
      body: 'You subscribed through Google Play on Android. Manage your payment details in the Play Store app or on the Google Play website.',
      buttonLabel: 'Open Google Play website',
    };
  }
  return {
    body: 'You subscribed through the App Store on an iPhone or iPad. Manage your payment details there, in Settings.',
    buttonLabel: null,
  };
}

/** A cancelled subscription whose paid period is over: the member is back on free. */
function hasEndedSubscription(summary: SubscriptionSummary, now: Date) {
  if (summary.status !== 'cancelled') return false;
  return !summary.current_period_end || dayjs(summary.current_period_end).isBefore(dayjs(now));
}

/** Trials are for first-time subscribers only, which the API reports directly. */
function hasHadSubscription(summary: SubscriptionSummary | null | undefined) {
  if (typeof summary?.has_used_trial === 'boolean') return summary.has_used_trial;
  return Boolean(
    summary
      && (summary.status === 'cancelled'
        || summary.cancel_at_period_end
        || summary.current_period_end
        || summary.trial_ends_at
        || summary.interval),
  );
}

/**
 * Whether there is a recurring subscription to change or cancel. Store purchases
 * always are. Web billing follows the API flag; an API that doesn't send it yet
 * counts as manageable when a billing period is attached, as this screen did before.
 */
function canManage(summary: SubscriptionSummary) {
  if (isStoreBilled(summary)) return true;
  if (typeof summary.can_manage_subscription === 'boolean') return summary.can_manage_subscription;
  return Boolean(summary.interval);
}

function withRequestState(state: PlanState, loading: boolean, error: unknown): PlanState {
  if (!loading && !error) return state;
  const label = loading ? 'Loading your plan…' : 'Plan unavailable';
  return { ...state, pro: { label, action: null }, free: { label, canDowngrade: false } };
}

function resolvePlanState({
  summary,
  selectedInterval,
  canCheckout,
  upgradeLabel = 'Start 14-day trial',
  now = new Date(),
}: PlanStateInput): PlanState {
  const subscribed = summary?.interval ?? null;
  const downgrade = (blockedReason?: string) => ({
    label: 'Downgrade to free',
    canDowngrade: true,
    ...(blockedReason ? { blockedReason } : {}),
  });

  if (!summary || summary.tier === 'free' || (summary.tier === 'pro' && hasEndedSubscription(summary, now))) {
    return {
      interval: selectedInterval ?? 'monthly',
      intervalControl: 'enabled',
      pro: canCheckout
        ? { label: hasHadSubscription(summary) ? 'Subscribe to Pro' : upgradeLabel, action: 'checkout' }
        : { label: 'Purchases unavailable', action: null },
      free: { label: 'Current plan', canDowngrade: false },
      cancelRow: null,
      note: canCheckout ? null : 'The store is still preparing this plan. Please check back shortly.',
    };
  }

  if (summary.tier === 'legacy') {
    return {
      interval: subscribed ?? 'monthly',
      intervalControl: 'hidden',
      pro: { label: 'Included in Legacy', action: null },
      free: downgrade('Your Legacy plan includes Pro. Contact support to change your plan.'),
      cancelRow: null,
      note: null,
    };
  }

  // Pro with nothing to manage: promos, lifetime, or a paused or cancelled web
  // subscription. A checkout here could charge them twice.
  if (!canManage(summary)) {
    const until = summary.current_period_end ? dayjs(summary.current_period_end).format('MMM D, YYYY') : null;
    return {
      interval: subscribed ?? 'monthly',
      intervalControl: subscribed ? 'disabled' : 'hidden',
      pro: { label: 'Current plan', action: null },
      free: downgrade(
        summary.status === 'cancelled'
          ? 'Your subscription is already cancelled. You’ll move to Free when it ends.'
          : 'Your Pro access has no subscription to cancel. Contact support to change your plan.',
      ),
      cancelRow: null,
      note:
        summary.status === 'cancelled'
          ? `Your subscription is cancelled. You’ll keep Pro features until ${until}.`
          : summary.status === 'paused'
            ? 'Your subscription is paused.'
            : subscribed
              ? 'Your Pro access has no recurring subscription to manage.'
              : null,
    };
  }

  const store = isStoreBilled(summary);
  const storeName = billingProviderName(summary.provider);
  const scheduled = summary.cancel_at_period_end === true;
  const pastDue = summary.status === 'past_due';

  // Only shown once auto-renew is off: downgrading is otherwise the Free card's button.
  const until = summary.current_period_end ? dayjs(summary.current_period_end).format('MMM D, YYYY') : null;
  const ends = until ? `Pro ends on ${until}.` : 'Pro ends at the end of this billing period.';
  const cancelRow: PlanState['cancelRow'] = scheduled
    ? {
        title: 'Auto-renew is off',
        body: store
          ? `${ends} To keep it, turn auto-renew back on in ${storeName}.`
          : `${ends} To keep it, turn auto-renew back on.`,
        action: store ? 'store' : 'resume',
        buttonLabel: store ? `Open ${storeName}` : 'Turn on auto-renew',
      }
    : null;

  if (scheduled) {
    return {
      interval: subscribed ?? 'monthly',
      intervalControl: subscribed ? 'disabled' : 'hidden',
      pro: { label: 'Current plan', action: null },
      free: downgrade('Auto-renew is already off. You’ll move to Free when your plan ends.'),
      cancelRow,
      note: null,
    };
  }

  if (pastDue) {
    return {
      interval: subscribed ?? 'monthly',
      intervalControl: subscribed ? 'disabled' : 'hidden',
      pro: { label: 'Update payment', action: 'manage' },
      free: downgrade(),
      cancelRow,
      note: 'Your last payment didn’t go through. Update your payment method to keep Pro.',
    };
  }

  if (!subscribed) {
    return {
      interval: 'monthly',
      intervalControl: 'hidden',
      pro: { label: 'Manage plan', action: 'manage' },
      free: downgrade(),
      cancelRow,
      note: null,
    };
  }

  const interval = selectedInterval ?? subscribed;
  return {
    interval,
    intervalControl: 'enabled',
    pro: interval === subscribed
      ? { label: 'Current plan', action: null }
      : { label: interval === 'annual' ? 'Upgrade' : 'Switch to monthly', action: 'manage' },
    free: downgrade(),
    cancelRow,
    note: null,
  };
}

export function getPlanState(input: PlanStateInput): PlanState {
  return withRequestState(resolvePlanState(input), input.loading, input.error);
}

export const PRO_PRICES = { monthly: 9.99, annual: 94.99 } as const;

/** Web `plan-catalog.ts` feature lists. */
export const FREE_FEATURES = [
  'Add stories, journals, and thoughts',
  'Core chat and memories',
  'Memory insights',
  'Standard uploads and storage (200 MB)',
  'Voice mode (60 minutes a month)',
] as const;
export const PRO_FEATURES = [
  'Everything in Free',
  'More voice mode time',
  'Bigger storage (10 GB)',
] as const;

/**
 * One line under the plan's name: its date ("Renews Jan 1, 2027"), after the status when
 * that needs attention. An active plan says nothing extra, and a trial or a cancelled
 * plan already says so in its date.
 */
export function planStatusLine(status: SubscriptionSummary['status'] | undefined, periodLabel: string | null | undefined): string {
  const attention = status === 'past_due' ? 'Past due' : status === 'paused' ? 'Paused' : '';
  const fallback = periodLabel ? '' : status === 'trialing' ? 'Trial' : status === 'cancelled' ? 'Cancelled' : '';
  return [attention || fallback, periodLabel].filter(Boolean).join(' · ');
}

/** Web billing: "Trial ends", "Access until" or "Renews", with the date. */
export function planPeriodLabel(summary: SubscriptionSummary | null | undefined): string | null {
  if (!summary) return null;
  const trialing = summary.status === 'trialing';
  const date = trialing ? summary.trial_ends_at : summary.current_period_end;
  if (!date || !dayjs(date).isValid()) return null;
  const prefix = trialing
    ? 'Trial ends'
    : summary.status === 'cancelled' || summary.cancel_at_period_end ? 'Access until' : 'Renews';
  return `${prefix} ${dayjs(date).format('MMM D, YYYY')}`;
}
