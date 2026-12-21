// @ts-nocheck
import { describe, expect, test } from 'bun:test';

describe('chat composer backdrop', () => {
  test('matches the Overview dock fade: the page colour with a fading edge', async () => {
    const source = await Bun.file(new URL('../../screens/ChatScreen.tsx', import.meta.url)).text();
    const overviewDock = await Bun.file(new URL('../../components/TabBar.tsx', import.meta.url)).text();

    expect(source).toContain('useThemeStyles(createStyles)');
    expect(source).toContain('(COLORS: ThemeColors)');
    expect(source).toContain('style={[styles.messageList, { marginTop: -listUnderHeader }]}');
    const blur = '<BlurView tint={dark ? \'dark\' : \'light\'} intensity={fade.blurIntensity}';
    expect(source).toContain(blur);
    expect(overviewDock).toContain(blur);
    // Both docks soften the same way on Light Sky.
    expect(source).toContain('const fade = dockFade({ dark, background: COLORS.background, blur: showInlineVoice });');
    expect(overviewDock).toContain('const fade = dockFade({ dark, background: COLORS.background });');
    expect(source).toContain("const dark = useResolvedAppearance() === 'dark'");
    expect(source).toContain("colors={['transparent', COLORS.textInverse]}");
    expect(source).toContain('top: -COMPOSER_FADE_RISE');
    // The fade is the page colour (dark like the background), not the grey popover glass.
    expect(source).toContain('backgroundColor: COLORS.pageFade');
    expect(overviewDock).toContain('backgroundColor: COLORS.pageFade');
    expect(source).toContain('style={[styles.composerBackdrop, { bottom: -insets.bottom, opacity: fade.opacity }]}');
    expect(source).toContain('pointerEvents="none"');
  });

  test('extends the backdrop through the safe area while keeping the input above it', async () => {
    const source = await Bun.file(new URL('../../screens/ChatScreen.tsx', import.meta.url)).text();
    expect(source).toContain('const insets = useSafeAreaInsets()');
    expect(source).toContain('bottom: -insets.bottom');
    expect(source).toContain("edges={['top', 'bottom']}");
    expect(source).toContain('parentOwnsBottomSafeArea');
  });
});
