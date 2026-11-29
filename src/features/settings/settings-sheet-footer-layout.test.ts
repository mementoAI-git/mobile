// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const fixedFooterSheets = [
  '../../components/sheets/SetupTwoFactorSheet.tsx',
].map((path) => ({
  path,
  source: readFileSync(new URL(path, import.meta.url), 'utf8'),
}));

describe('Settings sheet footer layout', () => {
  test('uses a bounded bottom-sheet container above fixed action footers', () => {
    for (const sheet of fixedFooterSheets) {
      expect(sheet.source).not.toMatch(
        /<BottomSheetView\s+style=\{\{\s*flex:\s*1\s*\}\}/,
      );
      expect(sheet.source).toMatch(
        /return\s*\(\s*<View\s+style=\{\{\s*flex:\s*1\s*\}\}/,
      );
      expect(sheet.source).toMatch(
        /<SheetScrollView[\s\S]*?style=\{\{[\s\S]*?flex:\s*1(?:,|\s*\})/,
      );
    }
  });

  test('disables dynamic sizing for fixed-height settings forms', () => {
    const manager = readFileSync(
      new URL('../../components/sheets/SheetManager.tsx', import.meta.url),
      'utf8',
    );

    for (const sheetName of ['setup-two-factor']) {
      expect(manager).toMatch(
        new RegExp(`'${sheetName}': \\{[^\\n]+dynamic: false`),
      );
    }
  });

  test('uses raw safe-area insets and never passes snap points or insets through verticalScale', () => {
    const manager = readFileSync(
      new URL('../../components/sheets/SheetManager.tsx', import.meta.url),
      'utf8',
    );
    expect(manager).not.toMatch(/verticalScale\(/);
    expect(manager).not.toMatch(/\bvs\(/);
    expect(manager).not.toMatch(/mvs\(/);
    // Top inset comes from the shared chrome (web's 8% gap, never under the status bar).
    expect(manager).toContain('{...chrome.props}');
    expect(manager).toContain('getSheetActionsBottomPadding(insets.bottom)');
  });

  test('uses 20px gutter in SheetManager container', () => {
    const manager = readFileSync(
      new URL('../../components/sheets/SheetManager.tsx', import.meta.url),
      'utf8',
    );
    expect(manager).not.toContain('screenGutter');
    expect(manager).toContain('paddingHorizontal: config?.horizontalPadding ?? 20');
  });

  test('Edit profile is a native sheet with its actions in a sticky top bar', () => {
    const layout = readFileSync(new URL('../../../app/settings/_layout.tsx', import.meta.url), 'utf8');
    const form = readFileSync(new URL('../../components/settings/EditProfileForm.tsx', import.meta.url), 'utf8');
    const manager = readFileSync(new URL('../../components/sheets/SheetManager.tsx', import.meta.url), 'utf8');
    expect(layout).toMatch(/name="edit-profile"[\s\S]*?presentation: 'formSheet'/);
    expect(form).toContain('<NativeSheetHeader');
    expect(form).toContain('<View collapsable={false}');
    expect(form).toContain("toast('Your profile has been updated.', 'success')");
    expect(form).not.toContain('SheetScrollView');
    expect(manager).not.toContain("'edit-profile'");
  });
});
