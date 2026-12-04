import React, { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { TouchableOpacity } from '@/components/ui/Touchable';
import type { EnrichmentCategory } from '@/constants/enrichment';
import { TYPE } from '@/constants/typography';
import {
  ENRICHMENT_FIELDS,
  enrichmentFieldColor,
  type EnrichmentField,
} from '@/features/insights/insights-model';
import { useUserStats } from '@/hooks/queries/use-overview';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { EnrichmentFieldIcon, useFieldColorsDark } from './EnrichmentFieldIcon';
import { INSIGHTS_RADIUS } from './InsightsPrimitives';

type CategoryScore = { key: EnrichmentCategory; score?: number; unlocked?: boolean };

const ICON_SIZE = 36;
const ICON_GAP = 12;
const ROW_PADDING = 14;

/**
 * One field: icon, name, description and its score meter, with a chevron.
 * The whole row opens the field (web's Explore button).
 */
const FieldRow = React.memo(function FieldRow({
  field,
  score,
  first,
  onExplore,
}: {
  field: EnrichmentField;
  score: CategoryScore | undefined;
  first: boolean;
  onExplore: (field: EnrichmentCategory) => void;
}) {
  const colors = useThemeColors();
  const dark = useFieldColorsDark();
  const locked = score?.unlocked === false;
  const value = Math.round(Math.min(100, Math.max(0, Number(score?.score) || 0)));
  const explore = useCallback(() => {
    void Haptics.selectionAsync();
    onExplore(field.key);
  }, [field.key, onExplore]);
  return (
    <TouchableOpacity
      onPress={explore}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${field.label}, ${locked ? 'unlocks soon' : `${value}%`}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: ICON_GAP,
        padding: ROW_PADDING,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.strokeWeak,
      }}
    >
      <View style={{ alignSelf: 'flex-start' }}>
        <EnrichmentFieldIcon field={field.key} size={ICON_SIZE} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
        <View>
          <Text style={[TYPE.label, { color: colors.textStrong }]} numberOfLines={1}>
            {field.label}
          </Text>
          <Text style={[TYPE.metadata, { color: colors.textBase, marginTop: 2 }]} numberOfLines={1}>
            {field.description}
          </Text>
        </View>
        {locked ? (
          <Text style={[TYPE.metadata, { color: colors.textWeak }]}>Unlocks soon</Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={`${field.label} score`}
              accessibilityValue={{ min: 0, max: 100, now: value }}
              style={{ flex: 1, height: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.strokeWeak }}
            >
              <View
                style={{
                  width: `${value}%`,
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: enrichmentFieldColor(field.key, dark),
                }}
              />
            </View>
            <Text style={[TYPE.metadata, { color: colors.textBase, minWidth: 32, textAlign: 'right', fontVariant: ['tabular-nums'] }]}>
              {value}%
            </Text>
          </View>
        )}
      </View>
      <ChevronRight size={20} color={colors.textWeak} strokeWidth={1.75} />
    </TouchableOpacity>
  );
});

/** Web `enrichment-fields-table.tsx`, stacked the way web lays it out on phones. */
export function EnrichmentFieldsList({ onExplore }: { onExplore: (field: EnrichmentCategory) => void }) {
  const colors = useThemeColors();
  const { data: stats } = useUserStats();
  const scores = useMemo(
    () => new Map(((stats?.category_scores ?? []) as CategoryScore[]).map((score) => [score.key, score])),
    [stats?.category_scores],
  );
  return (
    <View
      accessibilityLabel="Enrichment fields"
      style={{
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.strokeWeak,
        borderRadius: INSIGHTS_RADIUS,
        backgroundColor: colors.fillWeak,
      }}
    >
      {ENRICHMENT_FIELDS.map((field, index) => (
        <FieldRow
          key={field.key}
          field={field}
          score={scores.get(field.key)}
          first={index === 0}
          onExplore={onExplore}
        />
      ))}
    </View>
  );
}
