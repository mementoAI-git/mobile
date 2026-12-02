import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
const editor = readFileSync('app/editor.tsx', 'utf8');
const privacy = readFileSync('src/components/sheets/PublishPrivacySheet.tsx', 'utf8');
describe('story publishing controls', () => {
  test('the top bar is the iOS compose pair: glass close and the round orange Done tick', () => {
    expect(editor).toContain('<SheetCloseButton onPress={handleCancel}');
    expect(editor).toContain('<SheetDoneButton');
    expect(editor).not.toContain('label="Drafts"');
    expect(editor).not.toContain('label="Next"');
    expect(editor).not.toContain('height: 34');
  });
  test('opens the audience sheet as a stacked native sheet with a scrollable body', () => {
    // A native sheet at 92% (StackedNativeSheet's default height).
    expect(privacy).toContain('<StackedNativeSheet ref={ref as never} onDismiss={resetDraft}>');
    expect(privacy).toContain('style={{ flex: 1 }}');
  });
  test('leaves room around selection checks and gives each selected card a tinted border', () => {
    expect(privacy).toContain('paddingTop: SHEET_GROUP_GAP, paddingBottom: 24');
    expect(privacy).toContain("draftMode === 'private' ? `${COLORS.error}40`");
    expect(privacy).toContain("draftMode === 'all' ? `${COLORS.info}40`");
    expect(privacy).toContain("maxWidth: '80%'");
  });
});


test('audience search uses the shared focus-aware input with bottom-sheet keyboard handling', () => {
  expect(privacy).toContain('InputComponent={SheetTextInput}');
  expect(privacy).toContain('accessibilityLabel="Search user or group"');
  expect(privacy).toContain('variant="rounded"');
});

describe('story editor bottom bar', () => {
  test('iOS 26 uses the SwiftUI glass toolbar with 44pt SF Symbol buttons', () => {
    const bar = readFileSync('src/components/ui/EditorActionBar.tsx', 'utf8');
    const native = readFileSync('src/components/ui/NativeStoryToolbar.ios.tsx', 'utf8');
    const types = readFileSync('src/components/ui/NativeStoryToolbar.types.ts', 'utf8');
    expect(bar).toContain('<NativeStoryToolbar');
    expect(native).toContain("glassEffect({ glass: { variant: 'regular' }, shape: 'capsule' })");
    expect(types).toContain('NATIVE_STORY_TOOL_SIZE = 44');
  });
  test('the editor leaves the bottom edge to the bar: 20pt above the screen, 8pt above the keyboard', () => {
    const bar = readFileSync('src/components/ui/EditorActionBar.tsx', 'utf8');
    expect(editor).toContain("edges={['top', 'left', 'right']}");
    expect(editor).toContain('placesOwnBottom');
    expect(bar).toContain('const STORY_BAR_SCREEN_GAP = 20;');
    expect(bar).toContain('const STORY_BAR_KEYBOARD_GAP = 8;');
  });
});

describe('story editor writing surface', () => {
  test('has no title or body placeholders; people just type', () => {
    const theme = readFileSync('src/features/editor/editor-theme.ts', 'utf8');
    expect(editor).not.toContain('placeholder="Title"');
    expect(editor).toContain('accessibilityLabel="Title"');
    expect(theme).toContain('content: none !important');
  });
  test('a downward swipe closes the keyboard', () => {
    const rich = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
    expect(rich).toContain('injectJS(SWIPE_DISMISS_SCRIPT)');
    expect(rich).toContain('Keyboard.dismiss()');
  });
  test('the bottom toolbar is 56pt: 6pt of glass around 44pt buttons', () => {
    const types = readFileSync('src/components/ui/NativeStoryToolbar.types.ts', 'utf8');
    expect(types).toContain('NATIVE_STORY_TOOLBAR_INSET = 6');
  });
});
