import React, { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from '@/lib/haptics';
import PhoneCall from 'lucide-react-native/icons/phone-call';
import { TAB_ICONS } from '@/constants/tab-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useVoicePressTarget } from '@/features/voice-control/hooks';

interface SettingsQuickActionsProps {
  onVoice: () => void;
  onInsights: () => void;
  onSearch: () => void;
}

/** Three equal buttons under the Settings profile, like WhatsApp's profile actions. */
export function SettingsQuickActions({ onVoice, onInsights, onSearch }: SettingsQuickActionsProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <QuickAction label="Voice" icon={<VoiceIcon />} onPress={onVoice} />
      <QuickAction label="Insights" icon={<EmojiIcon source={TAB_ICONS.insights} />} onPress={onInsights} />
      <QuickAction label="Search" icon={<EmojiIcon source={TAB_ICONS.search} />} onPress={onSearch} />
    </View>
  );
}

/** The phone icon from Talk on the Overview capture card. */
function VoiceIcon() {
  const colors = useThemeColors();
  return <PhoneCall size={22} color={colors.textStrong} strokeWidth={1.75} />;
}

/** The menu's emoji-style icons: the Insights light bulb and the search lens. */
function EmojiIcon({ source }: { source: number }) {
  return <Image source={source} style={{ width: 24, height: 24 }} accessible={false} />;
}

const QuickAction = React.memo(function QuickAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useVoicePressTarget(label, onPress, true);
  const handlePress = useCallback(() => {
    Haptics.selectionAsync();
    onPress();
  }, [onPress]);

  return (
    <Animated.View style={[{ flex: 1 }, animatedStyle]}>
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={() => { scale.value = withSpring(0.97); }}
        onPressOut={() => { scale.value = withSpring(1); }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          minHeight: 72,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingVertical: 12,
          backgroundColor: colors.fillWeak,
        }}
      >
        <View style={{ height: 24, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
        <Text numberOfLines={1} style={[TYPE.label, { color: colors.textStrong }]}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
});
