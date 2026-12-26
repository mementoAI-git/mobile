import React from 'react';
import { Text, View } from 'react-native';
import { ToolbarTextButton } from '@/components/ui/ToolbarTextButton';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { TYPE } from '@/constants/typography';
import { enrichmentStrength } from '@/features/overview/enrichment-strength';
import { useMemoriesStats, useUserStats } from '@/hooks/queries/use-overview';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUserStore } from '@/store';
import { INSIGHTS_RADIUS } from './InsightsPrimitives';

/** Web `memory-statistics.tsx`: three account figures in one row above the sections. */
export function MemoryStatistics() {
  const colors = useThemeColors();
  const streakOnUser = useUserStore((s) => s.user?.streak);
  const { data: stats, error, isLoading, refetch } = useUserStats();
  const { data: memoriesStats } = useMemoriesStats();
  const score = Math.min(100, Math.max(0, Number(stats?.enrichment_score) || 0));

  const metrics = [
    { label: 'Stories', value: memoriesStats?.stories_count ?? stats?.stories_count ?? 0 },
    { label: 'Current streak', value: Number(streakOnUser) || Number(stats?.streak_count) || 0 },
    { label: 'Enrichment score', value: enrichmentStrength(score) },
  ];
  const failed = Boolean(error) && !stats;

  return (
    <View accessibilityLabel="Memory statistics" style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {metrics.map((metric) => (
          // Liquid Glass tiles on iOS 26; the weak fill elsewhere.
          <GlassSurface
            key={metric.label}
            radius={INSIGHTS_RADIUS}
            style={{
              flexGrow: 1,
              flexShrink: 1,
              // Sized to its words, so "Getting started" fits beside the shorter figures.
              flexBasis: 'auto',
              minHeight: 76,
              justifyContent: 'center',
              gap: 6,
              paddingHorizontal: 10,
              paddingVertical: 14,
            }}
          >
            <Text style={[TYPE.bodyLargeSemi, { color: colors.textStrong, fontVariant: ['tabular-nums'] }]} numberOfLines={1}>
              {failed ? '—' : isLoading && !stats ? '…' : String(metric.value)}
            </Text>
            <Text style={[TYPE.bodySmall, { color: colors.textBase }]} numberOfLines={1}>
              {metric.label}
            </Text>
          </GlassSurface>
        ))}
      </View>
      {failed ? (
        <View style={{ alignSelf: 'center' }}>
          <ToolbarTextButton label="Retry statistics" onPress={() => void refetch()} />
        </View>
      ) : null}
    </View>
  );
}
