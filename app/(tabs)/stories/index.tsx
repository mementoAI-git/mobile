import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useVoiceContent } from '@/features/voice-control/hooks';
import { View, RefreshControl } from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView } from 'react-native-safe-area-context';
import BookOpen from 'lucide-react-native/icons/book-open';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Trash2 from 'lucide-react-native/icons/trash';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import List from 'lucide-react-native/icons/list';
import { CaptureFab } from '@/components/memory/CaptureFab';
import { StoryListRow } from '@/components/memory/StoryListRow';
import { StoryListRowB } from '@/components/memory/StoryListRowB';
import { StoryFilterTabs } from '@/components/memory/StoryFilterTabs';
import { MasonryMemoryGrid } from '@/components/memory/MasonryMemoryGrid';
import { Button, DashboardHeader, StoriesSkeleton, EmptyState, Spinner } from '@/components/ui';
import { useGuardianLensStore } from '@/store/guardian-lens.store';
import { TYPE } from '@/constants/typography';
import { minTouchTarget } from '@/constants/responsive';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useStoriesLogic } from '@/hooks/use-stories-logic';
import { useRouter } from 'expo-router';
import type { IMemory } from '@/types';
import { runtimeDiagnostics } from '@/lib/runtime-diagnostics';
import { useVoiceCall } from '@/hooks/use-voice-call';


const FILTERS = ['All', 'Bookmarked', 'Deleted'];

/**
 * List view row style. A (default): laid out like the Topics category rows. B: the compact
 * card rows with a small thumbnail. Keep both.
 */
const STORY_LIST_STYLE: 'A' | 'B' = 'A';

/** The view switch is a circle the height of the filter pills beside it. */
const VIEW_SWITCH_HEIGHT = minTouchTarget(44);
const VIEW_SWITCH_SIZE = {
  width: VIEW_SWITCH_HEIGHT,
  height: VIEW_SWITCH_HEIGHT,
  minHeight: VIEW_SWITCH_HEIGHT,
  paddingHorizontal: 0,
} as const;

export default function StoriesScreen() {
  const COLORS = useThemeColors();
  React.useEffect(() => {
    runtimeDiagnostics.record('screen', 'mount', { screen: 'stories' });
    return () => runtimeDiagnostics.record('screen', 'unmount', { screen: 'stories' });
  }, []);
  const router = useRouter();
  const {
    activeFilter,
    setActiveFilter,
    viewMode,
    handleToggleView,
    stories,
    stats,
    isLoading,
    isPullRefreshing,
    pullToRefresh,
    isFetchingNextPage,
    fetchNextPage,
    hasNextPage,
    handleCreateNew,
    isSwitchingFilter,
  } = useStoriesLogic();
  // "Which stories do I have?": the titles in the list, newest first.
  useVoiceContent('Stories in the list', () =>
    (stories ?? [])
      .slice(0, 15)
      .map((story, index) => `${index + 1}. ${story?.title || 'Untitled'}`)
      .join('; '),
  );

  const simulatedBeneficiary = useGuardianLensStore((s) => s.simulatedBeneficiary);
  const clearSimulation = useGuardianLensStore((s) => s.clearSimulation);

  const displayedStories = useMemo(() => {
    if (!simulatedBeneficiary) return stories;
    return stories.filter((s) => s.visibility !== 'private');
  }, [simulatedBeneficiary, stories]);

  // Switching filters: the stories dip as the tab changes and fade back in once the new
  // tab's stories are in, so the grid never swaps (or re-flows) in one jump. The tabs
  // themselves sit in the list header and stay put.
  const contentOpacity = useSharedValue(1);
  const reducedMotion = useReducedMotion();
  const filterMounted = useRef(false);
  useEffect(() => {
    if (!filterMounted.current) { filterMounted.current = true; return; }
    if (reducedMotion) return;
    contentOpacity.value = withTiming(0.35, { duration: 110 });
  }, [activeFilter, reducedMotion, contentOpacity]);
  useEffect(() => {
    if (!isSwitchingFilter) contentOpacity.value = withDelay(110, withTiming(1, { duration: 240 }));
  }, [isSwitchingFilter, displayedStories, contentOpacity]);

  const handleMemoryPress = useCallback(
    (id: string) => router.push({ pathname: '/(tabs)/stories/[id]', params: { id } }),
    [router],
  );

  const handleGridMemoryPress = useCallback(
    (memory: { _id: string }) => handleMemoryPress(memory._id),
    [handleMemoryPress],
  );

  const handleGridEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  // Talk opens a voice conversation; Record opens a new story already recording.
  const { openCall: handleTalk } = useVoiceCall();
  const handleRecord = useCallback(
    () => router.push({ pathname: '/editor', params: { mode: 'story', lockMode: 'true', autoRecord: 'true' } }),
    [router],
  );

  // Reanimated scroll tracking
  const scrollY = useSharedValue(0);

  // Stable renderItem for FlatList — compact row with thumbnail or identicon
  const renderListItem = useCallback(
    ({ item, index }: { item: IMemory; index: number }) => (
      <StoryListItem memory={item} onOpen={handleMemoryPress} first={index === 0} />
    ),
    [handleMemoryPress],
  );

  const handleSwitchView = useCallback(() => {
    handleToggleView(viewMode === 'grid' ? 'list' : 'grid');
    scrollY.value = 0;
  }, [handleToggleView, viewMode, scrollY]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => { scrollY.value = event.contentOffset.y; },
  });

  const filterTabs = useMemo(() => {
    const counts: Record<string, number | undefined> = {
      All: stats?.stories_count,
      Bookmarked: stats?.bookmark_count,
      Deleted: stats?.stories_deleted_count,
    };
    return FILTERS.map((filter) => ({
      key: filter,
      label: filter,
      count: counts[filter] ?? 0,
    }));
  }, [stats]);

  // Filters and the grid/list switch share one row.
  const listHeader = useMemo(() => (
    // 24px from the header and 24px to the first story: list rows (Style A) bring 16px of
    // their own top padding, so the row adds 8px; grid cards and Style B cards start flush.
    <View className={`flex-row items-center gap-2.5 px-4 pt-3 ${viewMode === 'list' && STORY_LIST_STYLE === 'A' ? 'pb-2' : 'pb-6'}`}>
      <StoryFilterTabs tabs={filterTabs} active={activeFilter} onSelect={setActiveFilter} />
      <Button
        variant="secondary"
        iconOnly
        rounded="full"
        style={VIEW_SWITCH_SIZE}
        accessibilityLabel={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
        onPress={handleSwitchView}
      >
        {viewMode === 'grid' ? <List size={20} color={COLORS.textStrong} /> : <LayoutGrid size={20} color={COLORS.textStrong} />}
      </Button>
    </View>
  ), [filterTabs, activeFilter, setActiveFilter, viewMode, handleSwitchView, COLORS.textStrong]);

  const showAllStories = useCallback(() => setActiveFilter('All'), [setActiveFilter]);

  // Simple empty state like the rest of the app: icon, title and a CTA, per tab.
  const emptyCopy = activeFilter === 'Bookmarked'
      ? { icon: Bookmark, title: 'No bookmarks yet', actionLabel: 'Browse your stories', onAction: showAllStories }
      : activeFilter === 'Deleted'
        ? { icon: Trash2, title: 'Nothing deleted', actionLabel: 'Back to your stories', onAction: showAllStories }
        : { icon: BookOpen, title: 'Your story begins here', actionLabel: 'Write your first story', onAction: handleCreateNew };

  const emptyState = (
    <EmptyState
      icon={emptyCopy.icon}
      title={emptyCopy.title}
      actionLabel={emptyCopy.actionLabel}
      onAction={emptyCopy.onAction}
      actionTone="inverse"
    />
  );

  return (
    <StoriesContentFade.Provider value={contentOpacity}>
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={['top']}>
      <DashboardHeader title="My Stories" />

      {simulatedBeneficiary && (
        <View className="mx-4 mt-2 mb-3 px-4 py-3 bg-warning/15 border border-warning/30 rounded-2xl flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5 flex-1 mr-2">
            <View className="size-2.5 rounded-full bg-warning mr-1" />
            <View className="flex-1">
              <Animated.Text style={[TYPE.metadata, { color: COLORS.warning }]}>
                GUARDIAN LENS ACTIVE
              </Animated.Text>
              <Animated.Text style={[TYPE.bodySmall, { color: COLORS.textStrong }]} numberOfLines={1}>
                Viewing as {simulatedBeneficiary.name} ({displayedStories.length} shared)
              </Animated.Text>
            </View>
          </View>
          <Button
            variant="secondary"
            rounded="full"
            iconOnly
            onPress={clearSimulation}
            accessibilityLabel="Exit Lens"
            className="bg-warning/25"
            style={{ minHeight: 0, paddingHorizontal: 12, paddingVertical: 6 }}
          >
            <Animated.Text style={[TYPE.buttonSmall, { color: COLORS.warning }]}>
              Exit Lens
            </Animated.Text>
          </Button>
        </View>
      )}

      <View className="flex-1">
        {isLoading && !stories.length ? (
          <>
            {listHeader}
            <StoriesSkeleton viewMode={viewMode} />
          </>
        ) : viewMode === 'grid' ? (
          <MasonryMemoryGrid
            memories={displayedStories}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={emptyState}
            onMemoryPress={handleGridMemoryPress}
            onEndReached={handleGridEndReached}
            refreshing={isPullRefreshing}
            loadingMore={isFetchingNextPage}
            onRefresh={pullToRefresh}
            scrollY={scrollY}
            contentOpacity={contentOpacity}
          />
        ) : (
          <Animated.FlatList
            data={displayedStories}
            keyExtractor={storyKey}
            initialNumToRender={8}
            maxToRenderPerBatch={5}
            windowSize={5}
            removeClippedSubviews
            ListHeaderComponent={listHeader}
            renderItem={renderListItem}
            contentContainerClassName="pb-40"
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={isPullRefreshing} onRefresh={pullToRefresh} tintColor={COLORS.brand} />}
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            onEndReached={handleGridEndReached}
            onEndReachedThreshold={0.5}
            ListFooterComponent={isFetchingNextPage ? <View className="py-6"><Spinner size="small" /></View> : null}
            ListEmptyComponent={<FadingContent>{emptyState}</FadingContent>}
          />
        )}

        <CaptureFab onTalk={handleTalk} onWrite={handleCreateNew} onRecord={handleRecord} />
      </View>
    </SafeAreaView>
    </StoriesContentFade.Provider>
  );
}

function storyKey(story: IMemory) { return story._id; }

/** The stories' fade while a filter switches (list mode); the grid takes it as a prop. */
const StoriesContentFade = React.createContext<SharedValue<number> | null>(null);

function FadingContent({ children }: { children: React.ReactNode }) {
  const fade = useContext(StoriesContentFade);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade ? fade.value : 1 }));
  return <Animated.View style={fadeStyle}>{children}</Animated.View>;
}

const StoryListItem = React.memo(function StoryListItem({ memory, onOpen, first }: {
  memory: IMemory;
  onOpen: (id: string) => void;
  first: boolean;
}) {
  const fade = useContext(StoriesContentFade);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade ? fade.value : 1 }));
  // Style A rows are divided by hairlines; Style B cards sit 12px apart.
  return STORY_LIST_STYLE === 'A' ? (
    <Animated.View style={[{ paddingHorizontal: 16 }, fadeStyle]}>
      <StoryListRow memory={memory} onOpen={onOpen} first={first} />
    </Animated.View>
  ) : (
    <Animated.View style={[{ paddingHorizontal: 16, paddingBottom: 12 }, fadeStyle]}>
      <StoryListRowB memory={memory} onOpen={onOpen} />
    </Animated.View>
  );
});
