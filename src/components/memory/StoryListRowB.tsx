import React, { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';
import dayjs from 'dayjs';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import MoreVertical from 'lucide-react-native/icons/ellipsis-vertical';
import Mic from 'lucide-react-native/icons/mic';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUiStore } from '@/store';
import type { IMemory } from '@/types';

import { StoryThumbnail, getStoryRowTitle, hasAudioAttachment, recordingDurationLabel } from './StoryListRow';

/**
 * Style B of the My Stories list: the compact card row (40px thumbnail, title, date and
 * length, options on the right). Kept to switch back to; pick it with STORY_LIST_STYLE in
 * app/(tabs)/stories/index.tsx.
 */
export const StoryListRowB = React.memo(function StoryListRowB({ memory, onOpen }: {
  memory: IMemory;
  onOpen: (id: string) => void;
}) {
  const COLORS = useThemeColors();
  const title = getStoryRowTitle(memory);
  const date = memory.created_at ? dayjs(memory.created_at).format('MMM DD, YYYY') : '';
  const isRecording = useMemo(() => hasAudioAttachment(memory), [memory]);
  const duration = useMemo(() => (isRecording ? recordingDurationLabel(memory) : ''), [isRecording, memory]);

  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const handlePressIn = useCallback(() => { scale.value = withSpring(0.97); }, [scale]);
  const handlePressOut = useCallback(() => { scale.value = withSpring(1); }, [scale]);

  const handlePress = useCallback(() => {
    Haptics.selectionAsync();
    onOpen(memory._id);
  }, [onOpen, memory._id]);

  const handleActions = useCallback(() => {
    Haptics.selectionAsync();
    useUiStore.getState().openSheet('memory-actions', { memory });
  }, [memory]);

  return (
    <Animated.View
      style={[animStyle, {
        backgroundColor: COLORS.fillWeak,
        borderColor: COLORS.strokeWeak,
        borderWidth: 1,
        borderRadius: 16,
      }]}
    >
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel={`Story: ${title}${isRecording ? ', recording' : ''}${duration ? `, ${duration}` : ''}${date ? `, ${date}` : ''}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, paddingRight: 64, minHeight: 74 }}
      >
        <StoryThumbnail memory={memory} size={40} radius={8} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text numberOfLines={1} style={[TYPE.bodyStrong, { color: COLORS.textStrong }]}>
            {title}
          </Text>
          {date || isRecording ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {/* Recordings: a mic first, then the date · length. */}
              {isRecording ? (
                <Mic size={12} color={COLORS.textWeak} strokeWidth={2} accessibilityLabel="Recording" />
              ) : null}
              {date ? (
                <Text style={[TYPE.metadata, { color: COLORS.textWeak }]} className="uppercase tracking-widest">
                  {date}
                </Text>
              ) : null}
              {duration ? (
                <>
                  {date ? <Text style={[TYPE.metadata, { color: COLORS.textWeak }]}>·</Text> : null}
                  <Text style={[TYPE.metadata, { color: COLORS.textWeak, fontVariant: ['tabular-nums'] }]} className="tracking-widest">
                    {duration}
                  </Text>
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={handleActions}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={`Options for ${title}`}
        style={{
          position: 'absolute',
          right: 12,
          top: '50%',
          marginTop: -22,
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MoreVertical size={18} color={COLORS.textStrong} />
      </TouchableOpacity>
    </Animated.View>
  );
});
