// @ts-nocheck
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('Clear all drafts sits after the list and asks before deleting', () => {
  const sheet = read('src/components/sheets/DraftsSheet.tsx');
  const ios = read('src/components/sheets/ClearDraftsButton.ios.tsx');
  const android = read('src/components/sheets/ClearDraftsButton.tsx');
  // The button comes after the rows, not above the list.
  expect(sheet.indexOf('<ClearDraftsButton')).toBeGreaterThan(sheet.indexOf('<DraftRow'));
  expect(sheet).toContain('onConfirm={handleClearAll}');
  expect(sheet).not.toContain('onPress={handleClearAll}');
  // Both platforms confirm with a destructive action and a cancel.
  expect(ios).toContain('<ConfirmationDialog');
  expect(ios).toContain('role="destructive"');
  expect(ios).toContain('role="cancel"');
  expect(android).toContain("style: 'destructive'");
  expect(android).toContain("style: 'cancel'");
});
