import type { ThemeColors } from '@/constants/tokens';
import { useThemeStyles } from '@/hooks/use-theme-colors';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Touchable';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { TYPE } from '@/constants/typography';
import { iconSize } from '@/constants/responsive';
import type { AccountWeekDay } from '@/features/account/account-overview';
import { ZapIconWarm } from '../ui';
import { StreakDays } from '@/components/overview/StreakCard';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface WeeklyProgressCardProps {
  weekDays: AccountWeekDay[];
  streakCount: number;
  storiesCount: number;
  reflectionsCount: number;
  onPress: () => void;
}

/** The Account streak card: the count, the last seven days (the strip Overview used to show), then reflections and stories. */
export const WeeklyProgressCard = React.memo(function WeeklyProgressCard({
  weekDays,
  streakCount,
  storiesCount,
  reflectionsCount,
  onPress,
}: WeeklyProgressCardProps) {
  const styles = useThemeStyles(createStyles);
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const days = `${streakCount} ${streakCount === 1 ? 'day' : 'days'}`;

  return (
    <Animated.View entering={FadeInDown.delay(320).duration(500)}>
      <AnimatedPressable
        onPress={onPress}
        onPressIn={() => { scale.value = withSpring(0.98); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        style={[styles.card, animatedStyle]}
        accessibilityRole="button"
        accessibilityLabel={`Weekly streak, ${days}. ${reflectionsCount} reflections, ${storiesCount} stories.`}
      >
        <View style={styles.titleRow}>
          <ZapIconWarm size={iconSize(20)} />
          <Text style={styles.title}>Weekly streak</Text>
        </View>

        <Text style={styles.count}>{days}</Text>

        <View style={styles.weekRow}>
          <StreakDays days={weekDays} />
        </View>

        <Text style={styles.totals}>
          <Text style={styles.totalValue}>{reflectionsCount}</Text>
          {` ${reflectionsCount === 1 ? 'reflection' : 'reflections'}     `}
          <Text style={styles.totalValue}>{storiesCount}</Text>
          {` ${storiesCount === 1 ? 'story' : 'stories'}`}
        </Text>
      </AnimatedPressable>
    </Animated.View>
  );
});

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.strokeWeak,
    backgroundColor: COLORS.fillWeak,
    padding: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: COLORS.textStrong,
    ...TYPE.buttonSmall,
  },
  count: {
    marginTop: 12,
    color: COLORS.textStrong,
    ...TYPE.streakCount,
  },
  // Stretches the seven-day strip edge to edge between the rules.
  weekRow: {
    marginTop: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.strokeWeak,
  },
  totals: {
    marginTop: 12,
    color: COLORS.textBase,
    ...TYPE.bodySmall,
  },
  totalValue: {
    color: COLORS.textStrong,
    ...TYPE.bodySmallStrong,
  },
});
