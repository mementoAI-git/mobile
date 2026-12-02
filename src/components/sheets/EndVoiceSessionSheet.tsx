import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import PhoneOff from 'lucide-react-native/icons/phone-off';
import { Button } from '@/components/ui/Button';
import { TYPE } from '@/constants/typography';
import { formatVoiceCallDuration } from '@/features/chat/voice-call-flow';
import { useVoiceCall } from '@/hooks/use-voice-call';
import { useUiStore } from '@/store';
import { SHEET_GROUP_GAP } from '@/features/layout/sheet-safe-area';

interface EndVoiceSessionSheetProps {
  /** The call's length when the sheet opened; the live clock takes over from the call itself. */
  duration: number;
  onEnd: () => void | Promise<void>;
  onClose: () => void;
}

const ACTION_HEIGHT = 52;

/**
 * Confirms ending a voice call. The call keeps running (and recording) while this is
 * open, so the clock stays live and the copy says where the recording stops.
 */
export function EndVoiceSessionSheet({ duration, onEnd, onClose }: EndVoiceSessionSheetProps) {
  const COLORS = useThemeColors();
  const { voice } = useVoiceCall();
  // The call is still going: show its live clock (never less than what it was on open).
  const seconds = Math.max(duration, voice.recordingTime);

  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reducedMotion) return;
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 600 }), withTiming(0.35, { duration: 600 })), -1, true);
  }, [pulse, reducedMotion]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View className="items-center pt-4" style={{ gap: SHEET_GROUP_GAP }}>
      <View className="items-center">
        <View className="size-16 items-center justify-center rounded-full" style={{ backgroundColor: COLORS.fillWeak }}>
          <PhoneOff size={28} color={COLORS.error} />
        </View>
        <Text className="mt-5 text-center text-text-strong" style={TYPE.sectionTitle}>
          End this voice session?
        </Text>
        {/* Live: the call is still recording while you decide. */}
        <View
          className="mt-3 flex-row items-center"
          style={{ gap: 8 }}
          accessible
          accessibilityLabel={`Still recording, ${formatVoiceCallDuration(seconds)}`}
        >
          <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.error }, dotStyle]} />
          <Text style={[TYPE.body, { color: COLORS.textBase, fontVariant: ['tabular-nums'] }]}>
            Recording · {formatVoiceCallDuration(seconds)}
          </Text>
        </View>
        <Text className="mt-2 text-center" style={[TYPE.bodySmall, { color: COLORS.textWeak, maxWidth: 280 }]}>
          The recording stops when you end the call.
        </Text>
      </View>

      <View className="w-full" style={{ gap: 12 }}>
        <Button
          variant="destructive"
          rounded="full"
          fullWidth
          style={{ height: ACTION_HEIGHT, minHeight: ACTION_HEIGHT, paddingVertical: 0 }}
          onPress={() => { useUiStore.getState().closeSheet(); void onEnd(); }}
        >
          End session
        </Button>
        <Button
          variant="secondary"
          rounded="full"
          fullWidth
          style={{ height: ACTION_HEIGHT, minHeight: ACTION_HEIGHT, paddingVertical: 0 }}
          onPress={onClose}
        >
          Keep talking
        </Button>
      </View>
    </View>
  );
}
