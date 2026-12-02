// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const sheet = readFileSync('src/components/sheets/UpgradePromptSheet.tsx', 'utf8');
const voiceCall = readFileSync('app/voice-call.tsx', 'utf8');
const voiceProvider = readFileSync('src/hooks/use-voice-call.tsx', 'utf8');
const manager = readFileSync('src/components/sheets/SheetManager.tsx', 'utf8');
const billing = readFileSync('src/hooks/use-billing-settings-logic.ts', 'utf8');

describe('the upgrade sheet', () => {
  test('is a native sheet: yearly and monthly side by side, one checkout button', () => {
    expect(manager).toContain("'upgrade-prompt': { component: UpgradePromptSheet, native: true");
    expect(sheet).toContain('accessibilityRole="radiogroup" accessibilityLabel="Billing period"');
    expect(sheet).toContain('name="Yearly"');
    expect(sheet).toContain('name="Monthly"');
    expect(sheet).toContain("useState<Plan>('annual')");
    expect(sheet).toContain("launchBillingCheckout({ tier: 'pro', interval: plan, returnPath, queryClient })");
    expect(sheet).toContain('borderColor: selected ? colors.brand : colors.strokeWeak');
  });

  test('keeps the store requirements: restore, terms, privacy and the disclosure', () => {
    expect(sheet).toContain('Restore Purchases');
    expect(sheet).toContain('Terms of Use');
    expect(sheet).toContain('Privacy Policy');
    expect(sheet).toContain('getIapShortDisclosureCopy()');
  });

  test('closes itself once the account is Pro, including after a restore', () => {
    expect(sheet).toContain('isProOrAbove');
    expect(sheet).toContain('closedForEntitlementRef');
    expect(sheet).toContain('if (await restorePurchases()) onClose?.();');
  });

  test('opens for voice on a free plan and from the billing page', () => {
    expect(voiceCall).not.toContain('VoiceUpgradeScreen');
    expect(voiceCall).toContain("openSheet('upgrade-prompt', { returnPath: '/(tabs)/chat' })");
    expect(voiceProvider).toContain("openSheet('upgrade-prompt', { returnPath: '/(tabs)/chat' })");
    expect(billing).toContain("openSheet('upgrade-prompt', { returnPath: '/settings/billing' })");
    // Pro members' Manage goes to My plan, not the upgrade sheet (which closes for Pro).
    expect(billing).toContain("router.push('/pricing')");
    expect(readFileSync('app/settings/billing.tsx', 'utf8')).toContain('onManage={handleManagePlan}');
  });
});
