// @ts-nocheck
import { describe, expect, test } from 'bun:test';

describe('settings and personal info navigation', () => {
  test('keeps every existing settings destination in the redesigned hub', async () => {
    const settings = await Bun.file(
      new URL('../../../app/settings/index.tsx', import.meta.url),
    ).text();

    expect(settings).not.toContain('<Redirect');
    expect(settings).toContain("'/settings/profile'");
    expect(settings).toContain("'/settings/account'");
    expect(settings).toContain("'/settings/privacy'");
    expect(settings).toContain("'/settings/beneficiaries'");
    expect(settings).toContain("'/settings/billing'");
    expect(settings).toContain("push('/settings/feedback')");
    expect(settings).toContain('handleLogout');
    // The hub stays as it is; contact and community links live on the Feedback page.
    expect(settings).not.toContain('JOIN OUR COMMUNITY');
    expect(settings).not.toContain('https://x.com');
  });

  test('hub labels match web; Milestones is the milestone list only', async () => {
    const settings = await Bun.file(new URL('../../../app/settings/index.tsx', import.meta.url)).text();
    const account = await Bun.file(new URL('../../../app/account.tsx', import.meta.url)).text();
    const milestones = await Bun.file(new URL('../../components/insights/MilestonesPanel.tsx', import.meta.url)).text();
    // Billing is reached from the plan card's "Usage and plan" row, as on web.
    expect(settings).not.toContain('label="Billing"');
    const labels = ['Profile', 'Security', 'People & Groups', 'Privacy & Account', 'Send Feedback']
      .map((label) => settings.indexOf(`label="${label}"`));
    expect(labels.every((index) => index > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(settings).toContain("'Logout'");
    expect(settings).not.toContain('Daily reflection ritual');
    expect(settings).not.toContain('Ceremonial Experience Lab');
    expect(account).not.toContain('Daily reflection ritual');
    expect(account).not.toContain('Ceremonial Experience Lab');
    // No ritual row, streak card or ceremony lab: the celebration sheets open in context.
    expect(milestones).not.toContain('Daily reflection ritual');
    expect(milestones).not.toContain('Ceremonial Experience Lab');
    expect(milestones).not.toContain('Current streak');
  });

  test('personal info opens the shared edit profile sheet', async () => {
    const profile = await Bun.file(
      new URL('../../../app/settings/profile.tsx', import.meta.url),
    ).text();

    expect(profile).toContain('title="Profile"');
    expect(profile).toContain('About me');
    // Each row opens the sheet on its own field.
    expect(profile).toContain("router.push({ pathname: '/settings/edit-profile', params: { focus } })");
    expect(profile).toContain("handleEdit('birthday')");
    expect(profile).toContain("handleEdit('location')");
    expect(profile).toContain("router.replace('/settings')");
    expect(profile).toContain('label="Display name"');
    expect(profile).toContain('label="City"');
    expect(profile).toContain('SettingsListGroup');
  });

  test('feedback offers email and the real community links', async () => {
    const feedback = await Bun.file(new URL('../../../app/settings/feedback.tsx', import.meta.url)).text();
    const links = await Bun.file(new URL('../../lib/community-links.ts', import.meta.url)).text();
    expect(feedback).toContain('label="Email us"');
    expect(feedback).toContain('label="Join us on Discord"');
    expect(feedback).toContain('label="Follow us on X"');
    expect(links).toContain("'info@mymemento.io'");
    expect(links).toContain("'https://discord.gg/RzR7xJSwYg'");
    expect(links).toContain("'https://x.com/MementoAI'");
  });
});
