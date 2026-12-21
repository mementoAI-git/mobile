// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { toSwiftColor } from '@/lib/swift-color';

const read = (path: string) => readFileSync(path, 'utf8');

describe('story ••• menu', () => {
  test('iOS uses the system menu: quick actions, Edit Details…, and a confirmed Delete', () => {
    const menu = read('src/components/memory/StoryActionsButton.ios.tsx');
    for (const label of ['"Share"', '"Copy Link"', "'Add Bookmark'", '"Discuss in Chat"', '"Edit Details…"', '"Delete Story"']) expect(menu).toContain(label);
    expect(menu).toContain('<Menu');
    expect(menu).toContain('<ConfirmationDialog');
    // Delete only asks; the confirmation's destructive button deletes.
    expect(menu).toContain('setConfirmingDelete(true)');
    expect(menu).toContain('(permanently ? actions.deletePermanently : actions.deleteStory)()');
  });

  test('a story in Deleted offers Restore and Delete permanently on iOS and Android', () => {
    const menu = read('src/components/memory/StoryActionsButton.ios.tsx');
    expect(menu).toContain('"Restore Story"');
    expect(menu).toContain('"Delete Permanently"');
    const sheet = read('src/components/sheets/MemoryActionsSheet.tsx');
    expect(sheet).toContain('"Restore story"');
    expect(sheet).toContain('"Delete permanently"');
    // Neither says a first delete can't be undone: it goes to Deleted.
    for (const source of [menu, sheet]) expect(source).toContain('MOVE_TO_DELETED_MESSAGE');
  });

  test('every story card and the story page use it', () => {
    for (const file of [
      'src/components/memory/StoryListRow.tsx',
      'src/components/memory/StoryListRowB.tsx',
      'src/components/memory/MasonryMemoryCard.tsx',
      'app/(tabs)/stories/[id].tsx',
    ]) {
      const source = read(file);
      expect(source, file).toContain('<StoryActionsButton');
      expect(source, file).not.toContain("openSheet('memory-actions'");
    }
    expect(read('app/(tabs)/stories/[id].tsx')).toContain('onDeleted={handleBack}');
  });

  test('editing lives in Story details: ✓ saves, ✕ discards; the Android actions sheet has no ✓', () => {
    const details = read('src/components/sheets/StoryDetailsSheet.tsx');
    expect(details).toContain('onDone={() => draft.save(tagInput)}');
    expect(details).toContain('title="Story details"');
    // iOS: a SwiftUI Form with system sections, a navigation-style audience row and swipe-to-remove tags.
    const form = read('src/components/sheets/StoryDetailsSheet.ios.tsx');
    expect(form).toContain('<Form');
    expect(form).toContain('<Section title="Who can see this"');
    expect(form).toContain('<SwipeActions');
    expect(form).toContain('onConfirm={() => draft.save(typed.current)}');
    const actions = read('src/components/sheets/MemoryActionsSheet.tsx');
    expect(actions).not.toContain('onDone=');
    expect(actions).toContain('label="Discuss in chat"');
    expect(actions).toContain('label="Edit details"');
  });

  test('SwiftUI colours: rgba tokens become #RRGGBBAA, hex passes through', () => {
    expect(toSwiftColor('rgba(0,0,0,0.52)')).toBe('#00000085');
    expect(toSwiftColor('rgba(255, 255, 255, 0.2)')).toBe('#FFFFFF33');
    expect(toSwiftColor('rgb(18,19,26)')).toBe('#12131AFF');
    expect(toSwiftColor('#E98246')).toBe('#E98246');
  });
});
