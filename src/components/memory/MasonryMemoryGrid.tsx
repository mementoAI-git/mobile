import { isCallRecordingStory } from '@/features/memories/call-recording-story';
import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { View, RefreshControl, useWindowDimensions } from 'react-native';
import { MasonryMemoryCard, TEXT_CARD_BODY_LINES } from './MasonryMemoryCard';
import { Spinner } from '@/components/ui/Spinner';
import type { IMemory } from '@/types';
import { COLORS } from '@/constants/tokens';
import { contentMaxWidth, screenGutter } from '@/constants/responsive';
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import {
  buildMasonryColumnLayout,
  getVisibleMasonryColumnLayout,
  type MasonryLayoutEntry,
} from '@/features/memories/masonry-layout';
import { handleMasonryScroll } from '@/features/memories/masonry-scroll';
import { useVoiceScroll } from '@/features/voice-control/hooks';

const COLUMN_COUNT = 2;
const COLUMN_GAP = 10; // px between the two columns
const CARD_GAP = 12;   // px between cards in the same column
const GRID_HORIZONTAL_PADDING = 20;
const WINDOW_OVERSCAN = 900;
const SCROLL_UPDATE_THRESHOLD = 96;
const MEDIA_ASPECT_RATIOS = [4 / 5, 5 / 6, 3 / 4, 1] as const;
/** A text card holding only its title and date, then each line of body it shows (up to six). */
const ESTIMATED_TEXT_CARD_HEIGHT = 84;
const ESTIMATED_BODY_LINE_HEIGHT = 20;
const ESTIMATED_CHARS_PER_LINE = 20;
const ESTIMATED_TITLE_HEIGHT = 42;

interface MasonryMemoryGridProps {
  memories: IMemory[];
  onEndReached?: () => void;
  refreshing?: boolean;
  loadingMore?: boolean;
  onRefresh?: () => void;
  ListHeaderComponent?: React.ReactElement | null;
  ListEmptyComponent?: React.ReactElement | null;
  onMemoryPress?: (memory: IMemory) => void;
  scrollY?: SharedValue<number>;
  /** Opacity for the cards (not the header), e.g. to fade stories while a filter switches. */
  contentOpacity?: SharedValue<number>;
}

/**
 * MasonryMemoryGrid — pure React Native 2-column masonry layout.
 *
 * Algorithm mirrors web/src/pages/dashboard/stories/components/grid.tsx:
 *   1. Start: distribute items round-robin across columns.
 *   2. After each card measures its height via onLayout, re-balance by
 *      inserting each subsequent item into the shortest column.
 *
 * No external library needed — same technique as the web implementation.
 */
export function MasonryMemoryGrid({
  memories,
  onEndReached,
  refreshing = false,
  loadingMore = false,
  onRefresh,
  ListHeaderComponent,
  ListEmptyComponent,
  onMemoryPress,
  scrollY,
  contentOpacity,
}: MasonryMemoryGridProps) {
  const contentFadeStyle = useAnimatedStyle(() => ({ opacity: contentOpacity ? contentOpacity.value : 1 }));
  const COLORS = useThemeColors();
  const { width, height: windowHeight } = useWindowDimensions();

  // Map from memory._id → measured height in pixels
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const layoutUpdatesRef = useRef<Record<string, number>>({});
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [scrollMetrics, setScrollMetrics] = useState({
    offsetY: 0,
    viewportHeight: windowHeight,
  });
  const scrollMetricsRef = useRef(scrollMetrics);
  const endReachedLockedRef = useRef(false);
  const lastReportedOffsetY = useSharedValue(0);
  const lastReportedViewportHeight = useSharedValue(windowHeight);

  useEffect(() => {
    if (!loadingMore) {
      endReachedLockedRef.current = false;
    }
  }, [loadingMore]);

  useEffect(() => {
    scrollMetricsRef.current = scrollMetrics;
  }, [scrollMetrics]);

  useEffect(() => {
    setScrollMetrics((prev) => {
      if (prev.viewportHeight === windowHeight) return prev;
      return { ...prev, viewportHeight: windowHeight };
    });
  }, [windowHeight]);

  // Stable item identity across paginated fetches. Each fetch produces new
  // object identities, which defeated every memo below and re-rendered all
  // cards on each append (the flicker). Reuse the previous object when the
  // content signature matches; any real change flows through as a new ref.
  const stableItemsRef = useRef(new Map<string, IMemory>());
  const stableMemories = useMemo(() => {
    const cache = stableItemsRef.current;
    const seen = new Set<string>();
    const next: IMemory[] = memories.map((memory) => {
      seen.add(memory._id);
      const prev = cache.get(memory._id);
      if (prev && memorySignature(prev) === memorySignature(memory)) {
        return prev;
      }
      cache.set(memory._id, memory);
      return memory;
    });
    for (const id of Array.from(cache.keys())) {
      if (!seen.has(id)) cache.delete(id);
    }
    return next;
  }, [memories]);

  useEffect(() => {
    const memoryIds = new Set(stableMemories.map((memory) => memory._id));
    Object.keys(layoutUpdatesRef.current).forEach((id) => {
      if (!memoryIds.has(id)) {
        delete layoutUpdatesRef.current[id];
      }
    });
    setMeasuredHeights((prev) => {
      let changed = false;
      const next: Record<string, number> = {};
      Object.entries(prev).forEach(([id, measuredHeight]) => {
        if (memoryIds.has(id)) {
          next[id] = measuredHeight;
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [memories]);

  const handleLayout = useCallback((id: string, height: number) => {
    if (layoutUpdatesRef.current[id] === height) return;
    layoutUpdatesRef.current[id] = height;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setMeasuredHeights((prev) => {
        let changed = false;
        const next = { ...prev };
        Object.entries(layoutUpdatesRef.current).forEach(([k, v]) => {
          if (prev[k] !== v) {
            next[k] = v;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 16);
  }, []);

  const handleHeaderLayout = useCallback((event: any) => {
    const nextHeight = event.nativeEvent.layout.height;
    setHeaderHeight((prev) => (Math.abs(prev - nextHeight) > 1 ? nextHeight : prev));
  }, []);

  const gutter = screenGutter(width);
  const effectiveWidth = contentMaxWidth(width);

  const columnWidth = useMemo(
    () => Math.max(1, Math.floor((effectiveWidth - gutter * 2 - COLUMN_GAP) / COLUMN_COUNT)),
    [effectiveWidth, gutter],
  );

  const estimateHeight = useCallback((memory: IMemory) => (
    estimateMasonryMemoryHeight(memory, columnWidth)
  ), [columnWidth]);

  const masonryLayout = useMemo(() => (
    buildMasonryColumnLayout({
      items: stableMemories,
      measuredHeights,
      estimateHeight,
      columnCount: COLUMN_COUNT,
      gap: CARD_GAP,
    })
  ), [estimateHeight, measuredHeights, stableMemories]);

  const visibleWindowTop = Math.max(0, scrollMetrics.offsetY - headerHeight);
  const visibleWindowBottom = visibleWindowTop + scrollMetrics.viewportHeight;

  const visibleColumns = useMemo(() => (
    getVisibleMasonryColumnLayout({
      columns: masonryLayout.columns,
      windowTop: visibleWindowTop,
      windowBottom: visibleWindowBottom,
      overscan: WINDOW_OVERSCAN,
    })
  ), [masonryLayout.columns, visibleWindowBottom, visibleWindowTop]);

  const handleScrollMetrics = useCallback(
    (offsetY: number, viewportHeight: number, contentHeight: number) => {
      const previous = scrollMetricsRef.current;
      const shouldUpdate =
        Math.abs(offsetY - previous.offsetY) >= SCROLL_UPDATE_THRESHOLD ||
        viewportHeight !== previous.viewportHeight;

      if (shouldUpdate) {
        const nextMetrics = { offsetY, viewportHeight };
        scrollMetricsRef.current = nextMetrics;
        setScrollMetrics(nextMetrics);
      }

      const didTriggerEndReached = handleMasonryScroll({
        nativeEvent: {
          contentOffset: { y: offsetY },
          layoutMeasurement: { height: viewportHeight },
          contentSize: { height: contentHeight },
        },
      }, {
        onEndReached,
        canTriggerEndReached: !loadingMore && !endReachedLockedRef.current,
      });

      if (didTriggerEndReached) {
        endReachedLockedRef.current = true;
      }
    },
    [loadingMore, onEndReached],
  );

  // Lets voice scroll this screen ("scroll down", "go to the top").
  const voiceScrollRef = useVoiceScroll<Animated.ScrollView>();
  const animatedScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      if (scrollY) {
        scrollY.value = event.contentOffset.y;
      }

      const offsetY = event.contentOffset.y;
      const viewportHeight = event.layoutMeasurement.height;
      const contentHeight = event.contentSize.height;
      const isNearEnd = viewportHeight + offsetY >= contentHeight - 200;
      const shouldReport =
        Math.abs(offsetY - lastReportedOffsetY.value) >= SCROLL_UPDATE_THRESHOLD ||
        viewportHeight !== lastReportedViewportHeight.value ||
        isNearEnd;

      if (shouldReport) {
        lastReportedOffsetY.value = offsetY;
        lastReportedViewportHeight.value = viewportHeight;
        runOnJS(handleScrollMetrics)(offsetY, viewportHeight, contentHeight);
      }
    },
  });

  return (
    <Animated.ScrollView
      ref={voiceScrollRef}
      showsVerticalScrollIndicator={false}
      onScroll={animatedScrollHandler}
      scrollEventThrottle={16}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.brand} />
        ) : undefined
      }
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      {/* Header (search bar, filters, action buttons) */}
      {ListHeaderComponent ? (
        <View onLayout={handleHeaderLayout} style={{ maxWidth: effectiveWidth, width: '100%', alignSelf: 'center' }}>
          {ListHeaderComponent}
        </View>
      ) : null}

      {/* Two-column masonry layout or empty state */}
      {stableMemories.length === 0 ? (
        ListEmptyComponent ? (
          <Animated.View style={[{ maxWidth: effectiveWidth, width: '100%', alignSelf: 'center', paddingHorizontal: gutter, paddingTop: 32 }, contentFadeStyle]}>
            {ListEmptyComponent}
          </Animated.View>
        ) : null
      ) : (
        <Animated.View
          style={[{
            maxWidth: effectiveWidth,
            width: '100%',
            alignSelf: 'center',
            flexDirection: 'row',
            gap: COLUMN_GAP,
            paddingHorizontal: gutter,
            height: masonryLayout.containerHeight,
          }, contentFadeStyle]}
        >
          {visibleColumns.map((col, colIndex) => (
            <View key={`col-${colIndex}`} style={{ flex: 1, height: masonryLayout.containerHeight, position: 'relative' }}>
              {col.map((entry) => (
                <MasonryGridItem
                  key={getMasonryItemKey(entry.item)}
                  entry={entry}
                  onMeasure={handleLayout}
                  onMemoryPress={onMemoryPress}
                />
              ))}
            </View>
          ))}
        </Animated.View>
      )}

      {/* Pagination footer — visible while the next page loads */}
      {loadingMore && stableMemories.length > 0 ? (
        <View style={{ paddingVertical: 24, alignItems: 'center' }}>
          <Spinner size="small" />
        </View>
      ) : null}
    </Animated.ScrollView>
  );
}

function memorySignature(memory: IMemory): string {
  return [
    memory.updated_at,
    memory.bookmarked,
    memory.enrichment_status,
    memory.title,
    memory.body?.length ?? 0,
    memory.attachments?.length ?? 0,
    memory.attachments?.[0]?._id ?? '',
  ].join('|');
}

function stableHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = s.charCodeAt(i) + ((h << 5) - h);
  }
  return Math.abs(h);
}

function estimateMasonryMemoryHeight(memory: IMemory, columnWidth: number) {
  const seed = stableHash(memory._id || memory.title || '');
  const bannerMedia =
    memory.attachments?.find((attachment) => attachment.type?.startsWith('image/')) ??
    memory.attachments?.find((attachment) => attachment.type?.startsWith('video/'));
  const audioMedia = memory.attachments?.find((attachment) => attachment.type?.startsWith('audio/'));
  const bodyText = memory.body?.replace(/<[^>]+>/g, '').trim() ?? '';

  // Recorded conversations render as recording cards even with a transcript.
  if (bannerMedia || (audioMedia && (!bodyText || isCallRecordingStory(memory, audioMedia)))) {
    const aspectRatio = MEDIA_ASPECT_RATIOS[seed % MEDIA_ASPECT_RATIOS.length];
    return columnWidth / aspectRatio + ESTIMATED_TITLE_HEIGHT;
  }

  const bodyLines = Math.min(TEXT_CARD_BODY_LINES, Math.ceil(bodyText.length / ESTIMATED_CHARS_PER_LINE));
  return ESTIMATED_TEXT_CARD_HEIGHT + bodyLines * ESTIMATED_BODY_LINE_HEIGHT;
}

function getMasonryItemKey(memory: IMemory) {
  const firstAttachmentId = memory.attachments?.[0]?._id ?? 'none';
  return `${memory._id}-${firstAttachmentId}`;
}

const MasonryGridItem = React.memo(function MasonryGridItem({
  entry,
  onMeasure,
  onMemoryPress,
}: {
  entry: MasonryLayoutEntry<IMemory>;
  onMeasure: (id: string, height: number) => void;
  onMemoryPress?: (memory: IMemory) => void;
}) {
  const memory = entry.item;
  const handleItemLayout = useCallback((event: any) => {
    onMeasure(memory._id, event.nativeEvent.layout.height);
  }, [memory._id, onMeasure]);

  const handlePress = useCallback(() => {
    onMemoryPress?.(memory);
  }, [memory, onMemoryPress]);

  return (
    <View
      onLayout={handleItemLayout}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: entry.top,
      }}
    >
      <MasonryMemoryCard
        memory={memory}
        onPress={onMemoryPress ? handlePress : undefined}
      />
    </View>
  );
});
