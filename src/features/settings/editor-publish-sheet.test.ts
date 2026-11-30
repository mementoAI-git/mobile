// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const editor = readFileSync('app/editor.tsx', 'utf8');
const storyRichEditor = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
const publishPrivacySheet = readFileSync('src/components/sheets/PublishPrivacySheet.tsx', 'utf8');

describe('editor saving (no publish sheet, no drafts)', () => {
  test('has no publish sheet, drafts sheet or success screen', () => {
    expect(editor).not.toContain('PublishModalInner');
    expect(editor).not.toContain('publishSheetRef');
    expect(editor).not.toContain('DraftsSheet');
    expect(editor).not.toContain('PublishSuccessView');
    expect(editor).not.toContain('label="Next"');
    expect(editor).not.toContain('label="Drafts"');
  });

  test('Done is the round orange tick, and it and close both save the story', () => {
    expect(editor).toContain('<SheetDoneButton');
    expect(editor).toContain("onPress={() => { void finishStory('done'); }}");
    expect(editor).toContain("const handleCancel = useCallback(() => { void finishStory('close'); }, [finishStory]);");
    expect(editor).toContain("result = await saveStory({ force: how === 'done' });");
  });

  test('saves are queued, created once and updated after', () => {
    expect(editor).toContain('saveChainRef.current.then(run, run)');
    expect(editor).toContain('useUpdateMemory(() => savedMemoryIdRef.current)');
    expect(editor).toContain('buildEditorPublishPayload({ ...snapshot, tags: initialTags, audience: storyAudience })');
  });

  test('leaving the app and Android back save too', () => {
    expect(editor).toContain("AppState.addEventListener('change'");
    expect(editor).toContain("BackHandler.addEventListener('hardwareBackPress'");
  });

  test('allows title, meaningful body, or uploaded attachments before continuing', () => {
    expect(editor).toContain("import { hasMeaningfulStoryBodyContent, storyBodyRepeatsTitle } from '@/features/editor/story-content'");
    expect(editor).toContain('const hasContent = hasMeaningfulStoryBodyContent(v);');
    expect(editor).toContain('const storyCanContinue = Boolean(title.trim()) || storyHasContent || uploadedIds.length > 0;');
    expect(editor).toContain('disabled={!storyCanContinue');
  });

  test('the audience sheet keeps beneficiaries, groups, and global visibility modes', () => {
    expect(publishPrivacySheet).toContain('useGroups');
    expect(publishPrivacySheet).toContain('Specific people & groups');
    expect(publishPrivacySheet).toContain("setDraftMode('specific')");
    expect(publishPrivacySheet).not.toContain("pointerEvents={isSpecific ? 'auto' : 'none'}");
  });

  test('does not force avoidIosKeyboard during native-to-webview focus handoff', () => {
    expect(storyRichEditor).not.toContain('avoidIosKeyboard: true');
    expect(storyRichEditor).toContain('useEditorBridge({');
  });
});
