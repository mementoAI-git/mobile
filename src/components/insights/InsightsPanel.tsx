import React, { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { TAB_ICONS } from '@/constants/tab-icons';
import { TYPE } from '@/constants/typography';
import { formatDayMonth, type Insight } from '@/features/insights/insights-model';
import { useInsightList } from '@/hooks/queries/use-insights';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { EnrichmentFieldIcon } from './EnrichmentFieldIcon';
import {
  INSIGHTS_CARD_GAP,
  INSIGHTS_CARD_MIN_HEIGHT,
  INSIGHTS_CARD_PADDING,
  INSIGHTS_RADIUS,
  InsightsMessage,
  InsightsPressable,
} from './InsightsPrimitives';

/** The icon is the field the insight leans toward most, which the API lists first. */
const InsightCard = React.memo(function InsightCard({
  insight,
  onOpen,
}: {
  insight: Insight;
  onOpen: (insight: Insight) => void;
}) {
  const colors = useThemeColors();
  const open = useCallback(() => onOpen(insight), [insight, onOpen]);
  return (
    <InsightsPressable
      onPress={open}
      accessibilityLabel={insight.title}
      style={{
        minHeight: INSIGHTS_CARD_MIN_HEIGHT,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 14,
        padding: INSIGHTS_CARD_PADDING,
        borderRadius: INSIGHTS_RADIUS,
        backgroundColor: colors.fillWeak,
      }}
    >
      <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <EnrichmentFieldIcon field={insight.categories[0]} size={32} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[TYPE.bodyStrong, { color: colors.textStrong }]}>{insight.title}</Text>
        <Text style={[TYPE.bodySmall, { color: colors.textBase, marginTop: 2 }]} numberOfLines={2}>
          {insight.body}
        </Text>
      </View>
    </InsightsPressable>
  );
});

/** Web `insights-panel.tsx`: patterns Memento found across several memories. */
export function InsightsPanel({ onOpen }: { onOpen: (insight: Insight) => void }) {
  const colors = useThemeColors();
  const { data: list, error, isLoading, refetch } = useInsightList();

  if (error && !list) {
    return (
      <InsightsMessage
        body="Couldn’t load your insights."
        actionLabel="Retry insights"
        onAction={() => void refetch()}
      />
    );
  }
  if (isLoading && !list) return <InsightsMessage loading body="Loading your insights…" />;

  if (!list?.insights?.length) {
    const checked = Boolean(list?.generated_at);
    const nextLook = formatDayMonth(list?.next_refresh_at);
    return (
      <InsightsMessage
        loading={list?.generating}
        icon={<Image source={TAB_ICONS.insights} style={{ width: 48, height: 48 }} accessible={false} />}
        title={
          list?.generating
            ? 'Looking across your memories…'
            : checked
              ? 'Nothing stands out yet'
              : 'Your insights are taking shape'
        }
        body={
          list?.generating
            ? 'This can take a moment.'
            : checked
              ? `Patterns appear once they repeat across your stories.${nextLook ? ` Next look: ${nextLook}.` : ''}`
              : 'Patterns appear here as your stories grow.'
        }
      />
    );
  }

  const nextLook = formatDayMonth(list.next_refresh_at);
  return (
    <View style={{ gap: INSIGHTS_CARD_GAP }}>
      {list.insights.map((insight) => (
        <InsightCard key={insight.id} insight={insight} onOpen={onOpen} />
      ))}
      {nextLook ? (
        <Text style={[TYPE.metadata, { color: colors.textWeak, textAlign: 'center', paddingTop: 8 }]}>
          {list.generating ? 'Looking for anything new.' : `Memento looks again around ${nextLook}.`}
        </Text>
      ) : null}
    </View>
  );
}
