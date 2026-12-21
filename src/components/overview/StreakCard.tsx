import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { ZapIconWarm } from '@/components/ui/icons/CapsuleStatIcons';
import { iconSize } from '@/constants/responsive';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import type { AccountWeekDay } from '@/features/account/account-overview';
import { streakCardCopy } from '@/features/overview/streak-card';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';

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
              {/* Active days are a solid tick; the rest keep their date in an empty ring. */}
              <View style={[styles.ring, day.isToday && styles.ringToday, day.isCompleted && styles.ringActive]}>
                {day.isCompleted
                  ? <Check size={15} color={colors.activeText} strokeWidth={3} />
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
  // Lighter than the capture card below it, which stays the main thing on the page.
  card: {
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.strokeWeak,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lead: { ...TYPE.bodySmall, flexShrink: 1, color: colors.textBase },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  countText: { ...TYPE.bodySmallStrong, color: colors.textStrong, fontVariant: ['tabular-nums'] },
  days: { flexDirection: 'row' },
  day: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6 },
  label: { ...TYPE.chipLabel, color: colors.textWeak },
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
  ringToday: { borderColor: colors.textStrong },
  ringActive: { backgroundColor: colors.activeFill, borderColor: 'transparent' },
  date: { ...TYPE.chipLabel, color: colors.textWeak, fontVariant: ['tabular-nums'] },
});
