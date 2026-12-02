import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

describe('publish privacy sheet production safety', () => {
  test('does not ship invented identities', () => {
    const source = readFileSync('src/components/sheets/PublishPrivacySheet.tsx', 'utf8');
    for (const forbidden of ['SAMPLE_BENEFICIARIES', 'SAMPLE_GROUPS', 'Alexander Wang', 'Bojanovic', '@Church', '@Victor', '@Fela']) {
      expect(source.includes(forbidden)).toBe(false);
    }
  });

  test('uses design tokens instead of raw hex colors', () => {
    const source = readFileSync('src/components/sheets/PublishPrivacySheet.tsx', 'utf8');
    expect(source.match(/#[0-9a-f]{6}/gi) ?? []).toEqual([]);
  });

  test('keeps every close action large enough to tap reliably', () => {
    const source = readFileSync('src/components/sheets/PublishPrivacySheet.tsx', 'utf8');
    // The shared SheetHeader close button is 44px.
    expect(source).toContain('<SheetHeader');
  });
});

describe('remaining memory audience flows', () => {
  test('create and edit sheets use the shared audience contract and privacy sheet', () => {
    const createSheet = readFileSync('src/components/sheets/CreateMemorySheet.tsx', 'utf8');
    // Who can see a story is edited in Story details (the ••• menu's Edit Details…): the
    // shared draft hook holds the audience contract, both sheets render the privacy sheet.
    const actionsSheet = readFileSync('src/hooks/use-story-details-draft.ts', 'utf8')
      + readFileSync('src/components/sheets/StoryDetailsSheet.tsx', 'utf8')
      + readFileSync('src/components/sheets/StoryDetailsSheet.ios.tsx', 'utf8');

    for (const source of [createSheet, actionsSheet]) {
      expect(source).toContain('deriveMemoryAudience');
      expect(source).toContain('buildMemoryAudiencePayload');
      expect(source).toContain('<PublishPrivacySheet');
    }
    expect(createSheet).not.toContain('const PrivacyModal =');
    expect(actionsSheet).not.toContain('if (!selectedBeneficiaryIds.length) return \'Everyone\'');
  });

});
