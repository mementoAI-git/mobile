// @ts-nocheck
import { describe, expect, test } from 'bun:test';

describe('Security settings screen', () => {
  test('connects every reference action to real security behavior', async () => {
    const screen = await Bun.file(
      new URL('../../../app/settings/account.tsx', import.meta.url),
    ).text();
    const privacy = await Bun.file(
      new URL('../../../app/settings/privacy.tsx', import.meta.url),
    ).text();

    expect(screen).toContain('Security');
    expect(screen).toContain("openSheet('change-password')");
    expect(screen).toContain('useTwoFactorSettingsLogic');
    expect(screen).toContain('usePasskeys()');
    expect(screen).toContain('useRegisterPasskey()');
    expect(screen).toContain('Passkey.isSupported()');
    // Matches web: logging out other devices lives under Privacy & Account.
    expect(privacy).toContain('Log out of other devices');
    expect(`${screen}${privacy}`).not.toMatch(/text-gray-|text-slate-/);
  });
});
