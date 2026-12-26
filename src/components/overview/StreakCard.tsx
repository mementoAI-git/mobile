import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { ZapIconWarm } from '@/components/ui/icons/CapsuleStatIcons';
import { iconSize } from '@/constants/responsive';
import { LIGHT_SKY_COLORS } from '@/constants/appearance';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { AccountWeekDay } from '@/features/account/account-overview';
import { streakCardCopy } from '@/features/overview/streak-card';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';

/** Active rings: strong ink is too heavy on the blue Light Sky page, so there the dark tick alone marks the day. */
const activeRing = (colors: ThemeColors) => (colors === LIGHT_SKY_COLORS ? colors.strokeWeak : colors.textStrong);

/**
 * The last seven days, today last: active days ticked, the rest showing their date,
 * today ringed in the brand colour. Lives inside the Account page's streak card.
 */
export const StreakDays = React.memo(function StreakDays({ days }: { days: AccountWeekDay[] }) {
  const colors = useThemeColors();
  const styles = useThemeStyles(createStyles);
  return (
    <View style={styles.days}>
      {days.map((day) => (
        <View key={day.key} style={styles.day} accessible accessibilityLabel={`${day.fullDate ?? day.date}: ${day.isCompleted ? 'active' : 'no activity'}`}>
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
  );
});

/** The streak on Overview: one small pill under the greeting. Opens the streak sheet. */
export const StreakPill = React.memo(function StreakPill({ streak, days, onPress }: {
  streak: number;
  days: AccountWeekDay[];
  onPress: () => void;
}) {
  const styles = useThemeStyles(createStyles);
  const copy = streakCardCopy(streak, days);
  return (
    <Animated.View entering={FadeInDown.delay(60).duration(500)} style={styles.pillRow}>
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={copy.accessibilityLabel}
        accessibilityHint="Opens your streak"
        hitSlop={6}
        style={styles.pill}
      >
        <ZapIconWarm size={iconSize(14)} />
        <Text numberOfLines={1} style={styles.pillText}>{copy.count}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  // Sized to its words, sitting left under the greeting.
  pillRow: { flexDirection: 'row' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingLeft: 10, paddingRight: 12, paddingVertical: 6,
    borderRadius: 999, backgroundColor: colors.fillWeak,
  },
  pillText: { ...TYPE.label, color: colors.textStrong, fontVariant: ['tabular-nums'] },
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
