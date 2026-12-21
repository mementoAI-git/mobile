import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { ZapIconWarm } from '@/components/ui/icons/CapsuleStatIcons';
import { iconSize, responsiveSpace } from '@/constants/responsive';
import { LIGHT_SKY_COLORS } from '@/constants/appearance';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { AccountWeekDay } from '@/features/account/account-overview';
import { streakCardCopy } from '@/features/overview/streak-card';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';

/** Active rings: strong ink is too heavy on the blue Light Sky page, so there the dark tick alone marks the day. */
const activeRing = (colors: ThemeColors) => (colors === LIGHT_SKY_COLORS ? colors.strokeWeak : colors.textStrong);

/** The streak on Overview, under the greeting: the count, then the last seven days, today last. Opens the streak sheet. */
export const StreakCard = React.memo(function StreakCard({ streak, days, onPress }: {
  streak: number;
  days: AccountWeekDay[];
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const copy = streakCardCopy(streak, days);

  return (
    <Animated.View entering={FadeInDown.delay(60).duration(500)}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={copy.accessibilityLabel}
        accessibilityHint="Opens your streak"
        style={styles.card}
      >
        <View style={styles.top}>
          <Text numberOfLines={1} style={styles.lead}>{copy.lead}</Text>
          <View style={styles.count}>
            <ZapIconWarm size={iconSize(16)} />
            <Text numberOfLines={1} style={styles.countText}>{copy.count}</Text>
          </View>
        </View>
        <View style={styles.days}>
          {days.map((day) => (
            <View key={day.key} style={styles.day}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.label, day.isToday && styles.labelToday]}>{day.label}</Text>
              {/* Active days are ticked in a strong outline, the rest keep their date in a faint ring; today's ring is the brand colour. */}
              <View style={[styles.ring, day.isCompleted && styles.ringActive, day.isToday && styles.ringToday]}>
                {day.isCompleted
                  ? <Check size={15} color={colors.textStrong} strokeWidth={2.5} />
                  : <Text maxFontSizeMultiplier={1.1} style={[styles.date, day.isToday && styles.labelToday]}>{day.date}</Text>}
              </View>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  // No box: it reads as part of the greeting, and the capture card below is the first card on the page.
  // A small inset: round shapes flush with the page edge look wider than the cards around them.
  card: { gap: 12, paddingHorizontal: responsiveSpace(8) },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lead: { ...TYPE.bodySmall, flexShrink: 1, color: colors.textStrong },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  countText: { ...TYPE.label, color: colors.textStrong, fontVariant: ['tabular-nums'] },
  // Columns are as wide as their ring, so the first and last line up with the text above.
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 30, alignItems: 'center', gap: 6 },
  // Wider than the column so a day name is never cut short.
  label: { ...TYPE.chipLabel, width: 40, textAlign: 'center', color: colors.textBase },
  labelToday: { color: colors.textStrong },
  ring: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.strokeWeak,
  },
  ringActive: { borderColor: activeRing(colors) },
  ringToday: { borderColor: colors.brand },
  date: { ...TYPE.chipLabel, color: colors.textBase, fontVariant: ['tabular-nums'] },
});
