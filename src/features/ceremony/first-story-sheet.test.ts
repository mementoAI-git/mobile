import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';

describe('first story celebration', () => {
  const sheet = readFileSync('src/components/sheets/FirstStoryMilestoneSheet.tsx', 'utf8');
  test('is a native bottom sheet', () => {
    expect(readFileSync('src/components/sheets/SheetManager.tsx', 'utf8')).toContain("'first-story-milestone': { component: FirstStoryMilestoneSheet, native: true");
  });
  test('brings back the publish-success artwork and share card, with confetti', () => {
    expect(sheet).toContain('PUBLISH_SUCCESS_ASSETS.surfer');
    expect(sheet).toContain('<SuccessRays');
    expect(sheet).toContain('Or share on social media');
    expect(sheet).toContain('<Confetti />');
    expect(sheet).not.toContain('Chapter 1');
    expect(existsSync('src/components/sheets/FirstStoryMilestoneSheet.ios.tsx')).toBe(false);
  });
  test('shares only through useShareStoryLink, so a private story never goes out as a dead link', () => {
    expect(sheet).toContain('shareStoryLink(memoryId, copyLink, onClose)');
    expect(sheet).toContain('shareStoryLink(memoryId, async () => { await successActions.share(platform, shareUrl); }, onClose)');
  });
  test('never appears in the chat', () => {
    expect(readFileSync('src/screens/ChatScreen.tsx', 'utf8')).not.toContain('MilestoneCard');
  });
});
