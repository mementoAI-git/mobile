import React, { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from '@/lib/haptics';
import MoreHorizontal from 'lucide-react-native/icons/ellipsis';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { getQuestionIdenticonUrl } from '@/features/explore/question-presentation';
import type { ObservationItem } from '@/features/insights/insights-model';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUiStore } from '@/store';
import {
  INSIGHTS_CARD_GAP,
  INSIGHTS_CARD_MIN_HEIGHT,
  INSIGHTS_CARD_PADDING,
  INSIGHTS_RADIUS,
  InsightsPressable,
} from './InsightsPrimitives';

const ObservationCard = React.memo(function ObservationCard({
  item,
  onOpen,
}: {
  item: ObservationItem;
  onOpen: (item: ObservationItem) => void;
}) {
  const colors = useThemeColors();
  const open = useCallback(() => onOpen(item), [item, onOpen]);
  const openOptions = useCallback(() => {
    Haptics.selectionAsync();
    useUiStore.getState().openSheet('observation-note', { item, onOpenSources: onOpen });
  }, [item, onOpen]);

  return (
    <InsightsPressable
      onPress={open}
      accessibilityLabel={item.title}
      style={{
        minHeight: INSIGHTS_CARD_MIN_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: INSIGHTS_CARD_PADDING,
        paddingLeft: INSIGHTS_CARD_PADDING,
        // The ••• button's own 44pt target makes up the right padding.
        paddingRight: 4,
        borderRadius: INSIGHTS_RADIUS,
        backgroundColor: colors.fillWeak,
      }}
    >
      <Image
        source={{ uri: getQuestionIdenticonUrl(item.id) }}
        style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.fillWeak }}
        contentFit="cover"
        accessibilityElementsHidden
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[TYPE.bodyStrong, { color: colors.textStrong }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[TYPE.bodySmall, { color: colors.textBase, marginTop: 2 }]} numberOfLines={1}>
          {item.detail}
        </Text>
      </View>
      <TouchableOpacity
        onPress={openOptions}
        accessibilityRole="button"
        accessibilityLabel={`Options for ${item.title}`}
        hitSlop={4}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}
      >
        <MoreHorizontal size={20} color={colors.textBase} />
      </TouchableOpacity>
    </InsightsPressable>
  );
});

/** Web `observation-list.tsx`: notes and preferences, each with Sources, Edit and Forget. */
export function ObservationList({
  items,
  onOpen,
}: {
  items: ObservationItem[];
  onOpen: (item: ObservationItem) => void;
}) {
  return (
    <View style={{ gap: INSIGHTS_CARD_GAP }}>
      {items.map((item) => (
        <ObservationCard key={item.id} item={item} onOpen={onOpen} />
      ))}
    </View>
  );
}
