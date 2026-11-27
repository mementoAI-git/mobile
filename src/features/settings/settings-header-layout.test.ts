import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { getSettingsHeaderLayout } from './settings-header-layout';

describe('settings subpage header layout', () => {
  test('sizes a 44-point back target with the page gutter', () => {
    expect(getSettingsHeaderLayout()).toEqual({
      horizontalPadding: 16,
      actionSize: 44,
      iconSize: 22,
    });
  });

  test('Settings pages share the main screens’ title row and title style', () => {
    const subpage = readFileSync('src/components/settings/SettingsSubpageHeader.tsx', 'utf8');
    const dashboard = readFileSync('src/components/ui/DashboardHeader.tsx', 'utf8');
    for (const source of [subpage, dashboard]) {
      expect(source).toContain('SCREEN_HEADER_ROW');
      expect(source).toContain('SCREEN_HEADER_TITLE_GAP');
      expect(source).toContain('TYPE.dashboardTitle');
    }
    expect(dashboard).not.toContain('compactTitle');
    expect(readFileSync('app/settings/index.tsx', 'utf8')).toContain('<SettingsSubpageHeader title="Settings"');
  });
});
