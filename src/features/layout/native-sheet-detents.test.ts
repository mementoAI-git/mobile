import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { nativeSheetDetents, nativeSheetMinHeight } from './native-sheet-detents';

describe('native sheet detents', () => {
  test('fits content unless a sheet asks for fixed heights', () => {
    expect(nativeSheetDetents({})).toBe('fitToContents');
    expect(nativeSheetDetents(undefined)).toBe('fitToContents');
    expect(nativeSheetDetents({ nativeDetents: [0.8] })).toEqual([0.8]);
  });
});

describe('native sheet rollout', () => {

  const manager = readFileSync('src/components/sheets/SheetManager.tsx', 'utf8');
  const nativeSheets = [...manager.matchAll(/'([a-z-]+)': \{ component: \w+, native: true/g)].map((m) => m[1]).sort();

  test('every page but Capsules presents its sheets natively', () => {
    expect(nativeSheets).toEqual([
      // Settings
      'add-beneficiary', 'add-member-to-group', 'beneficiary-actions', 'cancel-subscription-confirmation',
      'change-password', 'create-group', 'delete-account-reason', 'edit-about-me', 'export-archive',
      'disable-two-factor', 'security-confirmation', 'setup-two-factor',
      // Overview
      'calendar-date', 'calendar-stories', 'first-story-milestone', 'recorder', 'streak', 'upgrade-success',
      // Stories
      'create-memory', 'memory-actions', 'memory-details', 'search-memory', 'share-memory',
      // Chat
      'ai-data-consent', 'digital-mind', 'emoji-picker', 'end-voice-session', 'rename-conversation',
      'voice-call-settings',
      // Insights
      'memory-insights', 'observation-note',
      // Topics and shared
      'select',
      // Global
      'appearance', 'daily-ritual', 'guardian-lens', 'upgrade-prompt',
    ].sort());
  });

  test('pickers and the editor and chat sheets open as stacked native sheets', () => {
    const layout = readFileSync('app/_layout.tsx', 'utf8');
    expect(layout).toMatch(/name="native-sheet-stacked"[\s\S]*?presentation: 'formSheet'/);
    for (const file of [
      'src/components/sheets/PublishPrivacySheet.tsx',
      'src/components/sheets/SelectFromMediaModal.tsx',
      'src/components/chat/EmojiPickerSheet.tsx',
      'src/components/chat/ChatAttachmentPickerSheet.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      expect(source).toContain('<StackedNativeSheet');
      expect(source).not.toMatch(/<BottomSheetModal\s/);
    }
  });

  test('native sheets have the route and the adaptive parts they rely on', () => {
    const route = readFileSync('app/native-sheet.tsx', 'utf8');
    const layout = readFileSync('app/_layout.tsx', 'utf8');
    expect(layout).toMatch(/name="native-sheet"[\s\S]*?presentation: 'formSheet'/);
    expect(route).toContain('<NativeSheetContext.Provider value>');
    for (const name of nativeSheets) expect(manager).not.toMatch(new RegExp(`'${name}'[^\\n]*BottomSheet`));
  });

  test('a closing native sheet keeps its own content and only its owner resets the open state', () => {
    const route = readFileSync('app/native-sheet.tsx', 'utf8');
    // Frozen once closing, so a sheet opened during the dismissal never shows in this one too.
    expect(route).toContain('if (closingRef.current || !activeSheet');
    expect(route).toContain('<Content {...shown.props}');
    // A late cleanup from an old route can't close or un-present a newer sheet.
    expect(route).toContain('if (nativeSheetPresence.owner !== routeId) return;');
  });
});

describe('native sheet minimum height', () => {
  test('content-fitted sheets are at least min(524pt, 92%) tall, like the app sheets', () => {
    expect(nativeSheetMinHeight({}, 844)).toBe(524);
    expect(nativeSheetMinHeight({}, 500)).toBe(460);
  });
  test('short confirmations and fixed-height sheets keep their own height', () => {
    expect(nativeSheetMinHeight({ compact: true }, 844)).toBeUndefined();
    expect(nativeSheetMinHeight({ nativeDetents: [0.5] }, 844)).toBeUndefined();
    expect(nativeSheetMinHeight(undefined, 844)).toBeUndefined();
  });
  test('the native sheet route applies it', () => {
    const route = readFileSync('app/native-sheet.tsx', 'utf8');
    expect(route).toContain('const minHeight = nativeSheetMinHeight(config, windowHeight);');
    expect(route).toContain('          minHeight,');
  });
});
