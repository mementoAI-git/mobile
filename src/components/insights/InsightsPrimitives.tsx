import React, { useCallback } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from '@/lib/haptics';
import { Spinner } from '@/components/ui';
import { ToolbarTextButton } from '@/components/ui/ToolbarTextButton';
import { Pressable } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';

/** Web `--insights-card` radius. */
export const INSIGHTS_RADIUS = 20;
/** One card layout for observations, preferences and insights: 16 padding, 12 between cards. */
export const INSIGHTS_CARD_PADDING = 16;
export const INSIGHTS_CARD_GAP = 12;
export const INSIGHTS_CARD_MIN_HEIGHT = 76;
/** Web `--insights-note`: a warm amber wash behind Memento's own words. */
export const INSIGHT_NOTE_FILL = 'rgba(217,154,28,0.12)';

/** A tappable insights card with the app's press weight and haptics. */
export function InsightsPressable({
  onPress,
  accessibilityLabel,
  style,
  children,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handlePress = useCallback(() => {
    Haptics.selectionAsync();
    onPress();
  }, [onPress]);
  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={handlePress}
        onPressIn={() => {
          scale.value = withSpring(0.97);
        }}
        onPressOut={() => {
          scale.value = withSpring(1);
        }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Web `.insights-empty`: loading, error and empty states share one calm panel. */
/** Empty-state icons sit bare above the title. */
export const EMPTY_ICON_SIZE = 32;

export function InsightsMessage({
  icon,
  loading,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  loading?: boolean;
  title?: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole={loading ? 'progressbar' : undefined}
      style={{
        minHeight: 240,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 40,
      }}
    >
      {loading ? (
        <Spinner size="small" color={colors.textWeak} />
      ) : (
        icon ?? null
      )}
      {title ? (
        <Text style={[TYPE.cardTitle, { color: colors.textStrong, textAlign: 'center', marginTop: loading || icon ? 16 : 0 }]}>
          {title}
        </Text>
      ) : null}
      {body ? (
        <Text style={[TYPE.bodySmall, { color: colors.textWeak, textAlign: 'center', maxWidth: 280, marginTop: title ? 6 : loading ? 12 : 0 }]}>
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 20 }}>
          <ToolbarTextButton label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}
