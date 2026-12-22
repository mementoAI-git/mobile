import React, { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { View, Text, ScrollView, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useIsMutating } from '@tanstack/react-query';
import Shuffle from 'lucide-react-native/icons/shuffle';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { TYPE } from '@/constants/typography';
import { getCategoryMeta } from '@/constants/categories';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { ContinueReflectingCard, REFLECTION_CARD_LINES } from '@/components/explore/ContinueReflectingCard';
import { ReflectionDeck } from '@/components/explore/ReflectionDeck';
import { SPOTLIGHT_CARD_HEIGHT, SpotlightBackground, SpotlightReflectionCard, type ReflectionCompose } from '@/components/explore/SpotlightReflectionCard';
import { useReflectionCardStyleStore } from '@/store/reflection-card-style.store';
import { questionArtworkSeed } from '@/features/explore/question-presentation';
import type { GestureType } from 'react-native-gesture-handler';
import { useDailyPrompts } from '@/hooks/queries/use-prompts';
import { useReflectionShuffleUsage } from '@/hooks/queries/use-reflection-shuffle';
import { useReflectionShuffle } from '@/hooks/mutations/use-reflection-shuffle';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useVoiceContent } from '@/features/voice-control/hooks';
import { canShuffleReflections, reflectionRouteParams, reflectionShuffleKey, rotateReflections } from '@/features/prompts/daily-reflections';
import { getPromptReplyCounts } from '@/features/prompts/prompt-reply-count';
import { avatarsForCard, createAvatarOrder, refreshAvatarOrder } from '@/features/prompts/reflection-avatars';
import type { IDashboardPromptSlot } from '@/types';
import { REFLECTION_CARD_GAP, reflectionCardWidth } from '@/features/prompts/reflection-card-size';

/** Matches the Overview page gutter, so cards scroll edge to edge and snap to it. */
const PAGE_GUTTER = 16;

/**
 * The single Topics card fits at most four lines of prompt above the footer and no more:
 * 23pt padding top and bottom, four prompt lines, a 16pt gap, the 24pt faces row and the border.
 */
const DECK_HEIGHT = Math.ceil(23 * 2 + REFLECTION_CARD_LINES * TYPE.reflectionTitle.lineHeight + 16 + 24 + 2);

const DailyReflectionCard = React.memo(function DailyReflectionCard({ row, replyCount, avatars, compact, fill = false }: {
  row: IDashboardPromptSlot;
  compact: boolean;
  fill?: boolean;
  replyCount: number;
  avatars: ImageSourcePropType[];
}) {
  const router = useRouter();
  const title = row.slot_kind === 'ai' ? row.ai_prompt_text : row.prompt.title;
  const category = row.slot_kind === 'static' ? getCategoryMeta(row.prompt.category) : null;
  const categoryLabel = category?.title || row.display_label || 'Who I am';
  // Opens the full reflection conversation, the same route topic cards use.
  const handlePress = useCallback(() => {
    router.push({ pathname: '/chat/[id]', params: reflectionRouteParams(row, categoryLabel) });
  }, [router, row, categoryLabel]);

  return (
    <ContinueReflectingCard
      title={title}
      categoryLabel={categoryLabel}
      personal={row.slot_kind === 'ai'}
      answered={row.answered}
      replyCount={replyCount}
      avatars={avatars}
      onPress={handlePress}
      compact={compact}
      fill={fill}
    />
  );
});

/** Option B on Topics: the same reflection, opened the same way, on the bold card. */
const SpotlightDailyReflectionCard = React.memo(function SpotlightDailyReflectionCard({ row, replyCount, avatars }: {
  row: IDashboardPromptSlot;
  replyCount: number;
  avatars: ImageSourcePropType[];
}) {
  const router = useRouter();
  const title = row.slot_kind === 'ai' ? row.ai_prompt_text : row.prompt.title;
  const category = row.slot_kind === 'static' ? getCategoryMeta(row.prompt.category) : null;
  const categoryLabel = category?.title || (row.slot_kind === 'ai' ? 'Just for you' : row.display_label) || 'Who I am';
  // Say it opens the reflection with the microphone on, Write it with the keyboard up.
  const handleOpen = useCallback((compose?: ReflectionCompose) => {
    const params = reflectionRouteParams(row, categoryLabel);
    router.push({ pathname: '/chat/[id]', params: compose ? { ...params, compose } : params });
  }, [router, row, categoryLabel]);
  return (
    <SpotlightReflectionCard
      title={title}
      artworkSeed={questionArtworkSeed(reflectionRouteParams(row, categoryLabel).id, title)}
      categoryLabel={categoryLabel}
      answered={row.answered}
      replyCount={replyCount}
      avatars={avatars}
      onOpen={handleOpen}
    />
  );
});

/**
 * Overview shows a row of cards that scrolls sideways.
 * `deck` (Topics) shows one fixed card whose content changes when you swipe sideways,
 * with dots below; pass `deckGestureRef` to the page's scroll view `waitFor` so the two don't fight.
 * `compact` gives the shorter row cards.
 */
export function DailyPromptSection({ compact = false, deck = false, deckGestureRef }: {
  compact?: boolean;
  deck?: boolean;
  deckGestureRef?: RefObject<GestureType | undefined>;
} = {}) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = reflectionCardWidth(windowWidth);
  const { data: prompts, isLoading, error, refetch } = useDailyPrompts();
  const { data: usage, error: usageError, refetch: refreshUsage } = useReflectionShuffleUsage();
  const { mutate: shuffle } = useReflectionShuffle();
  const shuffling = useIsMutating({ mutationKey: reflectionShuffleKey }) > 0;
  const [avatarOrder, setAvatarOrder] = useState(createAvatarOrder);
  const previousUsage = useRef<string | undefined>(undefined);
  const scrollRef = useRef<ScrollView>(null);
  const pressGuard = useRef(false);
  const revision = usage ? `${usage.resets_at}:${usage.used}` : 'loading';

  useFocusEffect(useCallback(() => {
    void refreshUsage();
    void refetch();
  }, [refreshUsage, refetch]));

  useEffect(() => {
    if (!usage) return;
    if (previousUsage.current && previousUsage.current !== revision) {
      setAvatarOrder(refreshAvatarOrder);
      scrollRef.current?.scrollTo({ x: 0, animated: !reducedMotion });
    }
    previousUsage.current = revision;
  }, [usage, revision, reducedMotion]);

  const cards = useMemo(() => {
    const rows = prompts ?? [];
    const counts = getPromptReplyCounts(rows);
    return rotateReflections(rows.map((row, index) => ({
      row,
      key: `${row.slot_kind}-${row.reflection_day_key}-${row.slot_kind === 'static' ? row.prompt._id : index}`,
      replyCount: counts[index],
      avatars: avatarsForCard(avatarOrder, index),
    })), usage?.used ?? 0);
  }, [prompts, usage?.used, avatarOrder]);

  const [deckIndex, setDeckIndex] = useState(0);
  // Settings › Preferences: try option B, the bold question card, on Topics.
  const bold = useReflectionCardStyleStore((state) => state.bold);
  const firstRow = cards[deck ? Math.min(deckIndex, cards.length - 1) : 0]?.row;
  const promptText = firstRow ? (firstRow.slot_kind === 'ai' ? firstRow.ai_prompt_text : firstRow.prompt.title) : '';
  // "Read me the prompt": Memento reads what the first card (or the Topics card) shows.
  useVoiceContent("Today's prompt", () => promptText ?? '', Boolean(promptText));

  const allowed = canShuffleReflections(cards.length, usage, shuffling || isLoading);
  const handleShuffle = useCallback(() => {
    if (!allowed || pressGuard.current) return;
    pressGuard.current = true;
    shuffle(undefined, { onSettled: () => { pressGuard.current = false; } });
  }, [allowed, shuffle]);
  const retryPrompts = useCallback(() => { void refetch(); }, [refetch]);
  const retryUsage = useCallback(() => { void refreshUsage(); }, [refreshUsage]);

  return (
    <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(300)} className="gap-4">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-0">
          <Text className="text-text-strong" style={TYPE.sectionTitle}>
            Continue <Text className="text-text-weak" style={TYPE.sectionTitleWeak}>reflecting</Text>
          </Text>
          {usage ? (
            <Text accessibilityLiveRegion="polite" className="text-text-weak" style={TYPE.bodySmall}>
              {usage.remaining === 0 ? 'Daily shuffle limit reached. Resets at midnight UTC.' : `${usage.remaining} ${usage.remaining === 1 ? 'shuffle' : 'shuffles'} left today`}
            </Text>
          ) : usageError ? (
            <Button variant="ghost" onPress={retryUsage}>Retry shuffle availability</Button>
          ) : <Text className="text-text-weak" style={TYPE.bodySmall}>Checking shuffle allowance…</Text>}
        </View>
        <Button variant="ghost" iconOnly size="md" accessibilityLabel="Shuffle reflections"
          disabled={!allowed} loading={shuffling} onPress={handleShuffle}>
          <Shuffle size={22} color={usage?.remaining === 0 ? colors.iconDisabled : colors.textStrong} />
        </Button>
      </View>
      {deck ? (
        // One deck for both styles, so its swipe stays registered with the page's scroll.
        <ReflectionDeck
          height={bold ? SPOTLIGHT_CARD_HEIGHT : DECK_HEIGHT}
          gestureRef={deckGestureRef}
          onActiveChange={setDeckIndex}
          cardClassName={bold ? 'overflow-hidden rounded-[28px]' : 'overflow-hidden rounded-[24px] border border-stroke-weak bg-fill-weaker'}
          background={bold && !isLoading ? <SpotlightBackground /> : null}
          placeholder={isLoading ? <Skeleton className={bold ? 'h-full w-full rounded-[28px]' : 'h-full w-full rounded-[24px]'} /> : null}
          items={isLoading ? [] : cards.map(({ key, ...props }) => ({
            key,
            label: props.row.slot_kind === 'ai' ? props.row.ai_prompt_text : props.row.prompt.title,
            content: bold
              ? <SpotlightDailyReflectionCard {...props} />
              : <DailyReflectionCard {...props} compact={false} fill />,
          }))}
        />
      ) : (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -PAGE_GUTTER }}
          contentContainerStyle={{ paddingHorizontal: PAGE_GUTTER, gap: REFLECTION_CARD_GAP }}
          snapToInterval={cardWidth + REFLECTION_CARD_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
        >
          {isLoading ? (
            <View className="flex-row" style={{ gap: REFLECTION_CARD_GAP }}>
              <Skeleton className={compact ? 'h-[200px] rounded-[24px]' : 'h-[230px] rounded-[24px]'} style={{ width: cardWidth }} />
              <Skeleton className={compact ? 'h-[200px] rounded-[24px]' : 'h-[230px] rounded-[24px]'} style={{ width: cardWidth }} />
            </View>
          ) : (
            <Animated.View key={revision} entering={reducedMotion ? undefined : FadeIn.duration(200)} className="flex-row" style={{ gap: REFLECTION_CARD_GAP }}>
              {cards.map(({ key, ...props }) => <DailyReflectionCard key={key} {...props} compact={compact} />)}
            </Animated.View>
          )}
        </ScrollView>
      )}
      {!!error && <Button variant="outline" onPress={retryPrompts}>Retry loading reflections</Button>}
      {!error && !isLoading && cards.length === 0 && (
        <Text className="text-text-weak" style={TYPE.body}>No reflections available today. Explore more topics below.</Text>
      )}
    </Animated.View>
  );
}
