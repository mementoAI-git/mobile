import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { COLORS } from '@/constants/tokens';
import { DARK_COLORS, DEEP_SKY_COLORS } from '@/constants/appearance';
import { buildEditorThemeCSS } from './editor-theme';

for (const [name, colors] of Object.entries({ light: COLORS, dark: DARK_COLORS, deepSky: DEEP_SKY_COLORS })) {
  test(`rich story content uses ${name} colors`, () => {
    const css = buildEditorThemeCSS(colors);
    expect(css).toContain(`background: ${colors.background}`);
    expect(css).toContain(`color: ${colors.textBase}`);
    expect(css).toContain(`color: ${colors.textStrong}`);
    expect(css).toContain(`color: ${colors.textMuted}`);
    expect(css).toContain(`caret-color: ${colors.textStrong}`);
    expect(css).toContain(`3px solid ${colors.brand}`);
    if (name !== 'light') expect(css).not.toContain('background: #ffffff');
  });
}

describe('theme changes preserve an open draft', () => {
  test('updates CSS after the WebView is ready without replacing story content', () => {
    const source = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
    expect(source).toContain('buildEditorThemeCSS(colors, { transparent: seeThrough, ruled, autoHeight })');
    expect(source).toContain("injectCSS(themeCSS, 'memento-theme')");
    expect(source).toContain('[isReady, themeCSS]');
    expect(source).not.toContain('background: #ffffff');
  });
  test('native editor and toolbar styles resolve explicit semantic roles', () => {
    for (const file of ['StoryRichEditor', 'EditorActionBar']) {
      const source = readFileSync(`src/components/ui/${file}.tsx`, 'utf8');
      expect(source).toContain('useThemeStyles(createStyles)');
      expect(source).not.toContain('useThemedStyles');
    }
  });
});


for (const [name, colors] of Object.entries({ light: COLORS, dark: DARK_COLORS, deepSky: DEEP_SKY_COLORS })) {
  test(`selected story text has an explicit contrasting pair in ${name}`, () => {
    const css = buildEditorThemeCSS(colors);
    for (const selector of ['::selection', '.highlight-background']) {
      const block = css.slice(css.indexOf(selector), css.indexOf('}', css.indexOf(selector)));
      expect(block).toContain(`background-color: ${colors.activeFill} !important`);
      expect(block).toContain(`color: ${colors.activeText} !important`);
      expect(block).toContain(`-webkit-text-fill-color: ${colors.activeText} !important`);
    }
  });
}

describe('ruled notebook paper (mobile story editor)', () => {
  test('rules sit one body line apart with a margin line, only when ruled', async () => {
    const { RULED_PITCH, RULED_TEXT_INSET } = await import('./ruled-paper');
    const ruled = buildEditorThemeCSS(COLORS, { ruled: true });
    expect(ruled).toContain(`background-size: 100% ${RULED_PITCH}px, 100% ${RULED_PITCH}px`);
    // On the page background, so the rules cover the whole scrollable story.
    expect(ruled).toContain('body {\n          background-image');
    expect(ruled).toContain(`${RULED_TEXT_INSET}px !important`);
    expect(ruled).toContain('margin: 0 !important');
    // A see-through page leaves the margin line to the native view behind it.
    expect(buildEditorThemeCSS(COLORS, { ruled: true, transparent: true })).not.toContain('to right');
    expect(buildEditorThemeCSS(COLORS)).not.toContain('repeat-y');
  });
  test('Add story and the story page are plain pages: no rules or margin line', () => {
    const editor = readFileSync('app/editor.tsx', 'utf8');
    const page = readFileSync('app/(tabs)/stories/[id].tsx', 'utf8');
    for (const source of [editor, page]) {
      expect(source).not.toContain('<RuledPaper');
      expect(source).not.toContain('RULED_');
    }
    expect(editor).not.toMatch(/\n\s+ruled\n/);
    expect(page).toContain('<StoryHtmlBody html={memory.body} />');
  });
});

describe('the story page scrolls as one sheet', () => {
  test('auto-height paints no rules or min-heights in the WebView, so the native page owns them', async () => {
    const { buildRuledPaperCSS } = await import('./ruled-paper');
    const { COLORS } = await import('@/constants/tokens');
    const css = buildRuledPaperCSS(COLORS, { withMargin: false, paintRules: false });
    expect(css).not.toContain('background-image');
    expect(css).not.toContain('100vh');
    expect(css).not.toContain('min-height: 100%');
  });

  test('the editor scrolls title and body together and follows the caret', () => {
    const editor = readFileSync('app/editor.tsx', 'utf8');
    expect(editor).toContain('autoHeight');
    expect(editor).toContain('onCaret={handleStoryCaret}');
    const rich = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
    expect(rich).toContain('dynamicHeight: autoHeight');
    expect(rich).toContain('bounces={!autoHeight}');
  });
});

describe('the story body can always be tapped and focused', () => {
  test('auto-height has a fixed floor instead of 100vh, natively and in the page', async () => {
    const { STORY_BODY_MIN_HEIGHT } = await import('./editor-theme');
    const css = buildEditorThemeCSS(COLORS, { autoHeight: true, transparent: true });
    expect(css).toContain(`min-height: ${STORY_BODY_MIN_HEIGHT}px`);
    expect(css).not.toContain('min-height: 100vh');
    const rich = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
    expect(rich).toContain('minHeight: STORY_BODY_MIN_HEIGHT');
  });
  test('a focus asked for before the editor is ready is kept, not dropped', () => {
    const rich = readFileSync('src/components/ui/StoryRichEditor.tsx', 'utf8');
    expect(rich).toContain('else pendingFocus.current = true;');
  });
});
