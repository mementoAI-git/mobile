import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Square from 'lucide-react-native/icons/square';
import X from 'lucide-react-native/icons/x';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { iconSize } from '@/constants/responsive';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { formatRecordingTime, hearsNothing, pushLevel, RECORDING_BAR_STEP } from '@/features/chat/recording-bar';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';

const BUTTON_SIZE = 36;
const WAVE_HEIGHT = 24;

/**
 * Dictating a message, on one line as in iMessage and on web: discard, a fine waveform,
 * the time, and a red stop. Everything but the stop is neutral.
 */
export const ChatRecordingBar = React.memo(function ChatRecordingBar({ levels, seconds, transcribing, onCancel, onStop }: {
  /** The recorder's latest levels, 0 to 1, newest last. */
  levels: number[];
  seconds: number;
  /** Stopped: the recording is being turned into text. */
  transcribing: boolean;
  onCancel: () => void;
  onStop: () => void;
}) {
  const colors = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const [width, setWidth] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const heard = useRef(false);

  // The recorder keeps a short window; the bar keeps enough to fill any phone.
  useEffect(() => {
    const latest = levels[levels.length - 1] ?? 0;
    if (latest > 0) heard.current = true;
    setHistory((current) => pushLevel(current, latest));
  }, [levels]);

  const count = Math.floor(width / RECORDING_BAR_STEP);
  const bars = count > 0 ? history.slice(-count) : [];
  const silent = hearsNothing(seconds, heard.current);

  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onCancel}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Cancel dictation"
        style={styles.button}
      >
        <X size={iconSize(18)} color={colors.textBase} strokeWidth={1.8} />
      </TouchableOpacity>

      {transcribing ? (
        <Text accessibilityLiveRegion="polite" numberOfLines={1} style={styles.status}>Transcribing…</Text>
      ) : silent ? (
        <Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={styles.status}>
          No sound detected. Check your microphone.
        </Text>
      ) : (
        <View
          onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.wave}
        >
          {bars.map((level, index) => (
            <View key={index} style={[styles.bar, { height: 4 + level * (WAVE_HEIGHT - 4) }]} />
          ))}
        </View>
      )}

      {transcribing ? null : (
        <Text accessibilityLabel={`Recording, ${formatRecordingTime(seconds)}`} style={styles.time}>
          {formatRecordingTime(seconds)}
        </Text>
      )}

      <TouchableOpacity
        onPress={onStop}
        disabled={transcribing}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={transcribing ? 'Transcribing dictation' : 'Stop dictation'}
        style={[styles.button, transcribing ? styles.waiting : styles.stop]}
      >
        {transcribing
          ? <ActivityIndicator size="small" color={colors.textBase} />
          : <Square size={iconSize(13)} color={colors.error} fill={colors.error} strokeWidth={0} />}
      </TouchableOpacity>
    </View>
  );
});

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '100%' },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  stop: { backgroundColor: `${colors.error}2E` },
  waiting: { backgroundColor: colors.fillWeak },
  wave: {
    flex: 1,
    minWidth: 0,
    height: WAVE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    overflow: 'hidden',
  },
  bar: { width: 2, borderRadius: 1, backgroundColor: colors.textBase },
  status: { ...TYPE.bodySmall, flex: 1, minWidth: 0, color: colors.textWeak },
  time: { ...TYPE.bodySmall, color: colors.textBase, fontVariant: ['tabular-nums'] },
});
