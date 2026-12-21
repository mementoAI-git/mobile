import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { TouchableOpacity } from '@/components/ui/Touchable';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { AccountWeekDay } from '@/features/account/account-overview';
import { streakCardCopy } from '@/features/overview/streak-card';
import { useThemeStyles } from '@/hooks/use-theme-colors';

/** The streak on Overview, under the greeting: the count, then the last seven days, today last. Opens the streak sheet. */
export const StreakCard = React.memo(function StreakCard({ streak, days, onPress }: {
  streak: number;
  days: AccountWeekDay[];
  onPress: () => void;
}) {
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
        <View>
          <Text style={styles.lead}>{copy.lead}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.count}>
            {copy.count}
            {copy.unit ? <Text style={styles.unit}> {copy.unit}</Text> : null}
          </Text>
        </View>
        <View style={styles.week}>
          {days.map((day) => (
            <View key={day.key} style={[styles.day, day.isCompleted && styles.dayActive, day.isToday && styles.dayToday]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.dayLabel, day.isCompleted && styles.onActive]}>{day.label}</Text>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.date, (day.isCompleted || day.isToday) && styles.onActive]}>{day.date}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    gap: 14,
    borderRadius: 20,
    padding: 16,
    backgroundColor: colors.fillWeak,
  },
  lead: { ...TYPE.bodySmall, color: colors.textBase },
  count: { ...TYPE.streakCount, color: colors.brand },
  unit: { ...TYPE.bodyLargeSemi, color: colors.brand },
  week: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.strokeWeak,
  },
  dayActive: { backgroundColor: colors.brandTint, borderColor: 'transparent' },
  dayToday: { borderColor: colors.brand },
  dayLabel: { ...TYPE.chipLabel, color: colors.textWeak },
  date: { ...TYPE.bodySmallStrong, color: colors.textWeak, fontVariant: ['tabular-nums'] },
  onActive: { color: colors.textStrong },
});
