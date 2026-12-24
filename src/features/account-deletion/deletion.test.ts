import { describe, expect, test } from 'bun:test';
import {
  buildDeleteAccountPayload,
  deletionReasonLabel,
  getStoreSubscriptionNotice,
  isDeletionConfirmed,
  maskEmail,
} from './deletion';

describe('store subscription notice', () => {
  test('Apple and Google Play subscribers are told to cancel in the store', () => {
    expect(getStoreSubscriptionNotice('apple', 'ios')?.store).toBe('apple');
    expect(getStoreSubscriptionNotice('apple', 'ios')?.body).toContain('Apple subscription keeps billing until you cancel it');
    expect(getStoreSubscriptionNotice('google', 'android')?.store).toBe('google');
    expect(getStoreSubscriptionNotice('google', 'android')?.body).toContain('Google Play subscription');
  });

  test('an unknown provider on iOS means App Store billing', () => {
    expect(getStoreSubscriptionNotice(undefined, 'ios')?.store).toBe('apple');
    expect(getStoreSubscriptionNotice(undefined, 'android')).toBeNull();
  });

  test('web billing gets no store notice', () => {
    expect(getStoreSubscriptionNotice('polar', 'ios')).toBeNull();
  });
});

describe('account deletion', () => {
  test('requires the exact confirmation word', () => {
    expect(isDeletionConfirmed('DELETE')).toBe(true);
    expect(isDeletionConfirmed('  DELETE ')).toBe(true);
    expect(isDeletionConfirmed('delete')).toBe(false);
    expect(isDeletionConfirmed('DELET')).toBe(false);
  });

  test('labels the chosen reason, defaulting to No reason', () => {
    expect(deletionReasonLabel(null)).toBe('No reason');
    expect(deletionReasonLabel('taking-break')).toBe('I’m taking a break');
  });

  test('masks the email like the design', () => {
    expect(maskEmail('grootxyz@gmail.com')).toBe('groot***gmail.com');
    expect(maskEmail('ab@x.io')).toBe('a***x.io');
    expect(maskEmail(undefined)).toBe('');
  });

  test('sends details only for Something else', () => {
    expect(buildDeleteAccountPayload({ reason: 'other', details: ' too slow ', exportData: true }))
      .toEqual({ reason: 'other', details: 'too slow', export_data: true });
    expect(buildDeleteAccountPayload({ reason: 'taking-break', details: 'ignored', exportData: false }))
      .toEqual({ reason: 'taking-break', export_data: false });
    expect(buildDeleteAccountPayload({ reason: null, details: '', exportData: false }))
      .toEqual({ export_data: false });
  });
});

describe('delete account screens', () => {
  const { readFileSync } = require('node:fs');
  const screen = readFileSync('app/settings/delete-account.tsx', 'utf8');
  const privacy = readFileSync('app/settings/privacy.tsx', 'utf8');
  const sheet = readFileSync('src/components/sheets/DeleteAccountReasonSheet.tsx', 'utf8');

  test('Privacy opens the full delete flow instead of a one-tap confirmation', () => {
    expect(privacy).toContain("router.push('/settings/delete-account'");
    expect(privacy).not.toContain("kind: 'delete-account'");
  });

  test('the flow explains, asks why, then needs DELETE typed', () => {
    // Same words as web's two-step dialog.
    expect(screen).toContain('Log in within <Text style={strong}>14 days</Text>');
    expect(screen).toContain('Why are you leaving?');
    expect(screen).toContain('Email me a copy of my data');
    expect(screen).toContain("openSheet('delete-account-reason'");
    expect(screen).toContain('disabled={!confirmed || busy}');
    expect(screen).toContain("'Delete account'");
    expect(screen).toContain('toast(');
    expect(sheet).toContain('Tell us why you’re leaving');
    expect(sheet).toContain('Tell us more');
  });
});
