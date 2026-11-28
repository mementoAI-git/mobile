import React, { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import dayjs from 'dayjs';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import MoreHorizontal from 'lucide-react-native/icons/ellipsis';
import Mic from 'lucide-react-native/icons/mic';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SignedAttachmentImage } from '@/components/ui/SignedAttachmentImage';
import { TYPE } from '@/constants/typography';
import { getQuestionIdenticonUrl } from '@/features/explore/question-presentation';
import { getMediaCategory } from '@/features/media/media-type';
import { formatVoiceNoteDuration } from '@/features/overview/capture-draft';
import { canRenderAttachmentUri } from '@/features/media/media-runtime-policy';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useUiStore } from '@/store';
import type { IMemory } from '@/types';

/**
 * Style A's cover: the Topics category row's 128px cover, 15% smaller, since most stories
 * show a pattern rather than a photo. Topics keeps 128px.
 */
const COVER_SIZE = Math.round(128 * 0.85);
const COVER_RADIUS = 14;

/** The story's own words as plain text (never the AI summary). */
function storyPreview(memory: IMemory) {
  return (memory.body ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The story's own image (or a video's poster) when it has one; otherwise null. */
export function findStoryThumbnail(memory: IMemory) {
  return memory.attachments?.find((attachment) => {
    if (attachment.thumbnail) return true;
    return canRenderAttachmentUri(attachment.url)
      && getMediaCategory({ mimeType: attachment.type, name: attachment.name, uri: attachment.url }) === 'image';
  }) ?? null;
}

/** Story thumbnail first; the DiceBear identicon seeded by the story id otherwise, or if the image fails. */
export const StoryThumbnail = React.memo(function StoryThumbnail({ memory, size, radius }: {
  memory: IMemory;
  size: number;
  radius: number;
}) {
  const COLORS = useThemeColors();
  const coverStyle = { width: size, height: size, borderRadius: radius };
  const attachment = useMemo(() => findStoryThumbnail(memory), [memory]);
  const [failed, setFailed] = useState(false);
  const handleError = useCallback(() => setFailed(true), []);
  const background = { backgroundColor: COLORS.fillWeak };

  if (attachment && !failed) {
    return (
      <SignedAttachmentImage
        attachment={attachment}
        context={{ memory_id: memory._id }}
        preferThumbnail
        resizeMode="cover"
        style={[coverStyle, background]}
        onError={handleError}
      />
    );
  }
  return (
    <Image
      source={{ uri: getQuestionIdenticonUrl(memory._id) }}
      style={[coverStyle, background]}
      contentFit="cover"
      cachePolicy="disk"
      accessibilityIgnoresInvertColors
    />
  );
});

/** Recordings (voice notes and recorded conversations) carry an audio attachment. */
function audioAttachments(memory: IMemory) {
  return (memory.attachments ?? []).filter((attachment) =>
    getMediaCategory({ mimeType: attachment.type, name: attachment.name, uri: attachment.url }) === 'audio');
}

export function hasAudioAttachment(memory: IMemory) {
  return audioAttachments(memory).length > 0;
}

/** Total length of a story's recordings as `m:ss`, or '' when unknown. */
export function recordingDurationLabel(memory: IMemory) {
  const seconds = audioAttachments(memory).reduce((total, attachment) => total + (Number(attachment.duration) || 0), 0);
  return seconds > 0 ? formatVoiceNoteDuration(seconds) : '';
}

export function getStoryRowTitle(memory: IMemory): string {
  const promptText = (memory as IMemory & { prompt_text?: string }).prompt_text?.trim();
  if (memory.prompt_type && promptText) return promptText;
  return memory.title?.trim() || 'Untitled story';
}

/** Style A (default): laid out like a Topics category row. Style B is StoryListRowB. */
export const StoryListRow = React.memo(function StoryListRow({ memory, onOpen }: {
  memory: IMemory;
  onOpen: (id: string) => void;
}) {
  const COLORS = useThemeColors();
  const title = getStoryRowTitle(memory);
  const date = memory.created_at ? dayjs(memory.created_at).format('MMM D, YYYY') : '';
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

  const preview = useMemo(() => storyPreview(memory), [memory]);

  // Laid out like a Topics category row: words on the left, the cover on the right,
  // a hairline above each row.
  return (
    <Animated.View style={[animStyle, { borderTopWidth: 1, borderTopColor: COLORS.strokeWeak }]}>
      <TouchableOpacity
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Story: ${title}${isRecording ? ', recording' : ''}${duration ? `, ${duration}` : ''}${date ? `, ${date}` : ''}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 }}
      >
        <View style={{ flex: 1, gap: 6 }}>
          <Text numberOfLines={2} style={[TYPE.bodyLargeSemi, { color: COLORS.textStrong }]}>
            {title}
          </Text>
          {preview ? (
            <Text numberOfLines={2} style={[TYPE.bodySmall, { color: COLORS.textWeak }]}>{preview}</Text>
          ) : null}
          {date || isRecording ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              {/* Recordings: a mic first, then the date · length. */}
              {isRecording ? (
                <Mic size={14} color={COLORS.textWeak} strokeWidth={2} accessibilityLabel="Recording" />
              ) : null}
              {date ? <Text style={[TYPE.metadata, { color: COLORS.textWeak }]}>{date}</Text> : null}
              {duration ? (
                <>
                  {date ? <Text style={[TYPE.metadata, { color: COLORS.textWeak }]}>·</Text> : null}
                  <Text style={[TYPE.metadata, { color: COLORS.textWeak, fontVariant: ['tabular-nums'] }]}>{duration}</Text>
                </>
              ) : null}
            </View>
          ) : null}
        </View>
        <View>
          <StoryThumbnail memory={memory} size={COVER_SIZE} radius={COVER_RADIUS} />
          {/* Story options, as on the grid cards: a small pill on the cover. */}
          <TouchableOpacity
            onPress={handleActions}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Options for ${title}`}
            className="absolute top-2 right-2 size-8 rounded-full bg-black/50 items-center justify-center"
          >
            <MoreHorizontal size={14} color={COLORS.textInverse} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
});
