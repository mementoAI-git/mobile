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
    expect(card).toContain('borderRadius={14}');
  });
});
