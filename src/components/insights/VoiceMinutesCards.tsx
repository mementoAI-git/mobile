import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AudioLines from 'lucide-react-native/icons/audio-lines';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { describeVoiceMonth, formatVoiceMinutes } from '@/features/chat/voice-usage';
import { useVoiceUsage } from '@/hooks/queries/use-voice-usage';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import { INSIGHTS_RADIUS } from './InsightsPrimitives';

function resetLabel(date: Date | null): string | null {
  if (!date) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Voice mode minutes, top of the Milestones tab, two lines each as on web: this month
 * (starts over at midnight on the 1st, local time) and all time. On the free plan the
 * month counts against its allowance; the reset date is there for screen readers.
 */
export function VoiceMinutesCards() {
  const styles = useThemeStyles(createStyles);
  const { data: usage, isLoading } = useVoiceUsage();
  if (!usage && !isLoading) return null;

  const month = usage ? describeVoiceMonth(usage) : { value: '—', usedUp: false };
  const allTime = usage ? formatVoiceMinutes(usage.allTimeSeconds) : '—';
  const resets = resetLabel(usage?.monthResetsAt ?? null);

  return (
    <View style={styles.row}>
      <VoiceCard
        label="This month"
        value={month.value}
        warning={month.usedUp}
        description={`Voice mode this month: ${month.value}.${resets ? ` Starts over ${resets}.` : ''}`}
      />
      <VoiceCard label="All time" value={allTime} description={`Voice mode all time: ${allTime}.`} />
    </View>
  );
}

function VoiceCard({ label, value, description, warning = false }: {
  label: string;
  value: string;
  description: string;
  warning?: boolean;
}) {
  const colors = useThemeColors();
  const styles = useThemeStyles(createStyles);
  return (
    <View accessible accessibilityLabel={description} style={styles.card}>
      <View style={styles.labelRow}>
        <AudioLines size={16} color={colors.brand} />
        <Text numberOfLines={1} style={styles.label}>{label}</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.value, warning && { color: colors.warning }]}>{value}</Text>
    </View>
  );
}

const createStyles = (c: ThemeColors) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: INSIGHTS_RADIUS,
    backgroundColor: c.fillWeak,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    ...TYPE.bodySmall,
    flexShrink: 1,
    color: c.textWeak,
  },
  value: {
    ...TYPE.insightStat,
    color: c.textStrong,
    fontVariant: ['tabular-nums'],
  },
});
