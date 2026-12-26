import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const screen = readFileSync('app/(tabs)/stories/index.tsx', 'utf8');
const card = readFileSync('src/components/memory/MasonryMemoryCard.tsx', 'utf8');

describe('mobile stories layout', () => {
  test('removes the intro, divider-producing stats and Pending filter', () => {
    expect(screen).not.toContain('A secure archive');
    expect(screen).not.toContain('<StatCard');
    expect(screen).toContain("const FILTERS = ['All', 'Bookmarked', 'Deleted']");
  });
  test('has no search field and keeps the view switch in the filter row', () => {
    expect(screen).not.toContain('<TextInput');
    expect(screen).not.toContain('placeholder="Search stories"');
    const header = screen.slice(screen.indexOf('const listHeader'), screen.indexOf('const emptyState'));
    expect(header).toContain('<StoryFilterTabs');
    expect(header).toContain('onPress={handleSwitchView}');
  });
  test('shows a count only on the selected filter and slides the highlight between filters', () => {
    const tabs = readFileSync('src/components/memory/StoryFilterTabs.tsx', 'utf8');
    expect(tabs).toContain('{active ? (');
    expect(tabs).toContain('withSpring(target.x');
    expect(tabs).toContain('layout={LAYOUT}');
  });
  test('renders both grid and list modes with the same visible stories and filters', () => {
    expect(screen).toContain("viewMode === 'grid'");
    expect(screen).toContain('<Animated.FlatList');
    expect(screen).toContain('data={displayedStories}');
    expect(screen.match(/ListHeaderComponent={listHeader}/g)).toHaveLength(2);
    expect(screen).toContain('onScroll={scrollHandler}');
  });
  test('clips all story card media and surfaces to 14px corners', () => {
    expect(card).not.toMatch(/rounded-(?:t-)?\[(20|24)px\]/);
    expect(card).toContain('rounded-[14px]');
    // Every title is inside its card: on photos and videos, and at the top of text and recordings.
    expect(card.match(/<CoverTitle title=/g)).toHaveLength(2);
    expect(card).not.toContain('Pinterest-style');
    expect(card).toContain('borderRadius={14}');
  });
  test('keeps both list styles: A like Topics with a smaller cover and no body preview, B the compact cards', () => {
    const rowA = readFileSync('src/components/memory/StoryListRow.tsx', 'utf8');
    const rowB = readFileSync('src/components/memory/StoryListRowB.tsx', 'utf8');
    const topics = readFileSync('src/components/explore/CategoryCard.tsx', 'utf8');
    expect(screen).toMatch(/const STORY_LIST_STYLE: 'A' \| 'B' = 'A';/);
    expect(screen).toContain('<StoryListRowB');
    expect(rowA).toContain('const COVER_SIZE = Math.round(128 * 0.85 * 0.85);');
    expect(rowA).not.toContain('storyPreview');
    expect(topics).toContain('const IMAGE_SIZE = 128;');
    expect(rowB).toContain('size={40} radius={8}');
  });
});

