/**
 * The upgrade sheet: opened wherever a free account reaches a Pro feature (voice calls,
 * capsules, the billing page's Upgrade). Direct, like the stores' own paywalls: what Pro
 * adds, the yearly and monthly plans side by side, one checkout button, and the store
 * requirements (restore, terms, privacy, disclosure) at the bottom. Managing an existing
 * plan stays on the My plan page (`app/pricing.tsx`).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from '@/lib/haptics';
import * as WebBrowser from 'expo-web-browser';
import { useQueryClient } from '@tanstack/react-query';
import AudioLines from 'lucide-react-native/icons/audio-lines';
import HardDrive from 'lucide-react-native/icons/hard-drive';
import BookHeart from 'lucide-react-native/icons/book-heart';
import { Button } from '@/components/ui';
import { BrandMarkIcon } from '@/components/onboarding/BrandMarkIcon';
import { SheetCloseButton } from '@/components/ui/SheetBarButton';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useSubscription } from '@/hooks/queries/use-subscription';
import { launchBillingCheckout } from '@/features/settings/billing-flow';
import {
  annualSavingsPercent,
  getIapShortDisclosureCopy,
  getTrialCopy,
  IAP_LEGAL_URLS,
  SUBSCRIBE_LABEL,
  useIAP,
  type IAPProduct,
} from '@/features/billing';
import { SheetActions, SHEET_FILL } from './SheetActions';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP } from '@/features/layout/sheet-safe-area';


type Plan = 'annual' | 'monthly';

/** What Pro adds (web `plan-catalog.ts` PRO_FEATURES), written out for the paywall. */
const PRO_BENEFITS = [
  { Icon: AudioLines, text: 'More time to talk with Memento by voice' },
  { Icon: HardDrive, text: '10 GB for photos, videos and recordings' },
  { Icon: BookHeart, text: 'Everything in the Free plan' },
] as const;

/** "$6.58" from a yearly price, in the product's own currency. */
function monthlyShare(product: Pick<IAPProduct, 'price' | 'currency'>): string | null {
  if (!(product.price > 0) || !product.currency) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: product.currency }).format(product.price / 12);
  } catch {
    return null;
  }
}

interface UpgradePromptSheetProps {
  onClose?: () => void;
  /** Where web checkout returns to. */
  returnPath?: string;
}

export function UpgradePromptSheet({ onClose, returnPath = '/(tabs)/overview' }: UpgradePromptSheetProps) {
  const colors = useThemeColors();
  const queryClient = useQueryClient();
  const { products, restorePurchases, restoring, purchasing } = useIAP();
  const { isProOrAbove } = useSubscription();
  const [plan, setPlan] = useState<Plan>('annual');
  const [loading, setLoading] = useState(false);

  // Already Pro (a purchase went through, or a stale prompt): nothing to sell.
  const closedForEntitlementRef = useRef(false);
  useEffect(() => {
    if (!isProOrAbove || closedForEntitlementRef.current) return;
    closedForEntitlementRef.current = true;
    onClose?.();
  }, [isProOrAbove, onClose]);

  const saving = annualSavingsPercent(products.monthly, products.annual);
  const annualMonthly = monthlyShare(products.annual);
  const selected = products[plan];
  /** A trial is promised only when the store offers one this account can still redeem. */
  const trialCopy = useMemo(() => getTrialCopy({
    platform: Platform.OS,
    freeTrial: selected.freeTrial,
    eligible: selected.introOfferEligible,
    storeAvailable: selected.storeAvailable,
    localizedPrice: selected.localizedPrice,
    interval: selected.interval,
  }), [selected]);
  const storeBilled = Platform.OS === 'ios' || Platform.OS === 'android';
  const ctaLabel = trialCopy?.label ?? (storeBilled ? SUBSCRIBE_LABEL : 'Upgrade to Pro');
  // The button names the trial and the chosen card shows the price, so no terms line repeats them.

  const choose = useCallback((next: Plan) => {
    void Haptics.selectionAsync();
    setPlan(next);
  }, []);

  const upgrade = useCallback(async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      const opened = await launchBillingCheckout({ tier: 'pro', interval: plan, returnPath, queryClient });
      if (opened) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onClose?.();
      }
    } finally {
      setLoading(false);
    }
  }, [plan, returnPath, queryClient, onClose]);

  const restore = useCallback(async () => {
    void Haptics.selectionAsync();
    if (await restorePurchases()) onClose?.();
  }, [restorePurchases, onClose]);

  const openTerms = useCallback(() => {
    void Haptics.selectionAsync();
    void WebBrowser.openBrowserAsync(IAP_LEGAL_URLS.terms);
  }, []);
  const openPrivacy = useCallback(() => {
    void Haptics.selectionAsync();
    void WebBrowser.openBrowserAsync(IAP_LEGAL_URLS.privacy);
  }, []);

  return (
    // Spacing: 32 between the sheet's groups (pitch, plans), 24 between sections inside a
    // group, and tighter steps inside a section.
    <View style={{ ...SHEET_FILL, gap: SHEET_GROUP_GAP }}>
      {/* A warm brand glow from the top of the sheet, bleeding past its padding. */}
      <LinearGradient
        pointerEvents="none"
        colors={[colors.brandTint, colors.brandSubtle, 'transparent']}
        locations={[0, 0.35, 0.7]}
        style={{ position: 'absolute', top: -12, left: -20, right: -20, height: 420 }}
      />

      {/* The pitch: mark and title as one block (like the welcome screen), then what Pro adds. */}
      <View style={{ gap: SHEET_SECTION_GAP }}>
        <View style={{ gap: 20 }}>
          {/* The Memento mark from the welcome screen, close on the right (a close-only sheet). */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <BrandMarkIcon size={61} />
            <SheetCloseButton onPress={() => onClose?.()} accessibilityLabel="Close upgrade" />
          </View>
          <Text accessibilityRole="header" style={[TYPE.displayTitle, { color: colors.textStrong }]}>
            {/* Broken by hand so the last line is never a lone word. */}
            {'Get more from\nevery memory'}
          </Text>
        </View>
        <View style={{ gap: 16 }}>
          {PRO_BENEFITS.map(({ Icon, text }) => (
            <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Icon size={22} color={colors.brand} strokeWidth={2} />
              <Text style={[TYPE.bodyLarge, { color: colors.textStrong, flex: 1 }]}>{text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* The plans: cards and the button together, then the store links a section below. */}
      <SheetActions style={{ gap: SHEET_SECTION_GAP }}>
        <View style={{ gap: 16 }}>
          {/* Yearly and monthly side by side; the chosen one gets the brand rim. */}
          <View accessibilityRole="radiogroup" accessibilityLabel="Billing period" style={{ flexDirection: 'row', gap: 12 }}>
            <PlanOption
              selected={plan === 'annual'}
              onPress={() => choose('annual')}
              name="Yearly"
              price={`${products.annual.localizedPrice}/yr`}
              detail={annualMonthly ? `That’s ${annualMonthly}/mo` : null}
              badge={saving ? `Save ${saving}%` : null}
            />
            <PlanOption
              selected={plan === 'monthly'}
              onPress={() => choose('monthly')}
              name="Monthly"
              price={`${products.monthly.localizedPrice}/mo`}
              detail={null}
              badge={null}
            />
          </View>

          <Button
            size="lg"
            rounded="full"
            fullWidth
            loading={loading || purchasing}
            disabled={!selected.storeAvailable && storeBilled}
            onPress={() => void upgrade()}
          >
            {ctaLabel}
          </Button>
        </View>

        {/* Store requirements: restore, the legal links and the subscription disclosure. */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <TouchableOpacity onPress={() => void restore()} disabled={restoring} accessibilityRole="link" hitSlop={8}>
              <Text className="underline" style={[TYPE.metadata, { color: colors.textBase }]}>{restoring ? 'Restoring…' : 'Restore Purchases'}</Text>
            </TouchableOpacity>
            <Text style={[TYPE.metadata, { color: colors.textWeak }]}>·</Text>
            <TouchableOpacity onPress={openTerms} accessibilityRole="link" hitSlop={8}>
              <Text className="underline" style={[TYPE.metadata, { color: colors.textBase }]}>Terms of Use</Text>
            </TouchableOpacity>
            <Text style={[TYPE.metadata, { color: colors.textWeak }]}>·</Text>
            <TouchableOpacity onPress={openPrivacy} accessibilityRole="link" hitSlop={8}>
              <Text className="underline" style={[TYPE.metadata, { color: colors.textBase }]}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>
          <Text lineBreakStrategyIOS="push-out" textBreakStrategy="balanced" style={[TYPE.metadata, { color: colors.textWeak, textAlign: 'center' }]}>{getIapShortDisclosureCopy()}</Text>
        </View>
      </SheetActions>
    </View>
  );
}

const PlanOption = React.memo(function PlanOption({ selected, onPress, name, price, detail, badge }: {
  selected: boolean;
  onPress: () => void;
  name: string;
  price: string;
  detail: string | null;
  badge: string | null;
}) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={[name, price, detail].filter(Boolean).join(', ')}
      activeOpacity={0.85}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 112,
        gap: 6,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: selected ? colors.brand : colors.strokeWeak,
        backgroundColor: selected ? colors.brandSubtle : colors.fillWeak,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <Text style={[TYPE.bodyLargeSemi, { color: colors.textStrong }]}>{name}</Text>
        {badge ? (
          <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.brand }}>
            <Text style={[TYPE.metadata, { color: colors.textInverse }]}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[TYPE.body, { color: colors.textStrong }]}>{price}</Text>
      {detail ? <Text style={[TYPE.bodySmall, { color: colors.textWeak, marginTop: 'auto' }]}>{detail}</Text> : null}
    </TouchableOpacity>
  );
});
