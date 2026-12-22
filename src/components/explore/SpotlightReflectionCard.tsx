import React, { useCallback } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Mic from 'lucide-react-native/icons/mic';
import PenLine from 'lucide-react-native/icons/pen-line';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import * as Haptics from '@/lib/haptics';
import { TYPE } from '@/constants/typography';
import { getPromptAccent } from '@/features/prompts/prompt-accent';
import { getQuestionIdenticonUrl } from '@/features/explore/question-presentation';

/** How a reflection opens from option B: ready to speak, ready to type, or just open. */
export type ReflectionCompose = 'say' | 'write';

const INK = '#FFFFFF';
const INK_SOFT = 'rgba(255,255,255,0.78)';
const ACCENT = '#FFE2CC';
const PILL_FILL = 'rgba(255,255,255,0.18)';
const PADDING = 22;
const QUESTION_LINES = 3;
const BUTTON_HEIGHT = 40;
/** The question's artwork, a small tilted sticker in the top corner (a stand-in until we pick a final visual). */
const STICKER = 48;

/**
 * Option B's card height: the label and sticker row, three lines of question and the buttons.
 * Fixed, so the card stays still while its question changes.
 */
export const SPOTLIGHT_CARD_HEIGHT = PADDING * 2 + STICKER + 10 + QUESTION_LINES * TYPE.spotlightQuestion.lineHeight + 18 + BUTTON_HEIGHT;

/** The fixed fill behind every question: Memento orange, warmer at the bottom. */
export function SpotlightBackground() {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['#F09A63', '#E5733A', '#D2602C']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}

/**
 * Option B for the Topics reflection card: the question on a bright card with its
 * artwork as a sticker, and Say it and Write it. Tapping the card opens the reflection,
 * the same as the current card; swiping sideways changes the question.
 */
export const SpotlightReflectionCard = React.memo(function SpotlightReflectionCard({
  title, artworkSeed, categoryLabel, answered, replyCount, avatars, onOpen,
}: {
  title: string;
  /** Seeds the question's artwork, the same image the reflection page shows. */
  artworkSeed: string;
  categoryLabel: string;
  answered: boolean;
  replyCount?: number;
  avatars: ImageSourcePropType[];
  onOpen: (compose?: ReflectionCompose) => void;
}) {
  const accent = getPromptAccent(title);
  const open = useCallback(() => { Haptics.selectionAsync(); onOpen(); }, [onOpen]);
  const say = useCallback(() => { Haptics.selectionAsync(); onOpen('say'); }, [onOpen]);
  const write = useCallback(() => { Haptics.selectionAsync(); onOpen('write'); }, [onOpen]);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={answered ? 'Answered today. Opens this reflection' : 'Opens this reflection'}
      voiceLabel={false}
      activeOpacity={0.92}
      onPress={open}
      style={styles.card}
    >
      <View style={styles.top}>
        <Text numberOfLines={1} style={[TYPE.label, styles.label]}>{categoryLabel}</Text>
        <Image
          source={{ uri: getQuestionIdenticonUrl(artworkSeed) }}
          style={styles.sticker}
          contentFit="cover"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </View>

      <Text numberOfLines={QUESTION_LINES} ellipsizeMode="tail" style={[TYPE.spotlightQuestion, styles.question]}>
        {accent ? (
          <>
            {title.slice(0, accent.start)}
            <Text style={[TYPE.spotlightQuestionAccent, { color: ACCENT }]}>{title.slice(accent.start, accent.end)}</Text>
            {title.slice(accent.end)}
          </>
        ) : title}
      </Text>

      <View style={styles.actions}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Say it" onPress={say} style={[styles.pill, styles.pillPrimary]}>
          <Mic size={16} color="#C9541F" strokeWidth={2.2} />
          <Text style={[TYPE.buttonSmall, { color: '#C9541F' }]}>Say it</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Write it" onPress={write} style={styles.pill}>
          <PenLine size={16} color={INK} strokeWidth={2.2} />
          <Text style={[TYPE.buttonSmall, { color: INK }]}>Write it</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        {answered ? (
          <View style={styles.answered}>
            <Check size={14} color={INK} strokeWidth={2.5} />
            <Text style={[TYPE.label, { color: INK }]}>Shared today</Text>
          </View>
        ) : typeof replyCount === 'number' ? (
          <View style={styles.replies} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.faces}>
              {avatars.map((source, index) => (
                <Image key={index} source={source} style={styles.face} />
              ))}
            </View>
            <Text style={[TYPE.label, { color: INK_SOFT }]}>{replyCount.toLocaleString('en-US')}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, padding: PADDING, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, height: STICKER },
  label: { color: INK_SOFT, flexShrink: 1 },
  replies: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  faces: { flexDirection: 'row', paddingLeft: 8 },
  face: { width: 20, height: 20, borderRadius: 10, marginLeft: -8, borderWidth: 1.5, borderColor: '#E5733A' },
  answered: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Tilted, with a white edge, like a sticker on the card.
  sticker: {
    width: STICKER, height: STICKER, borderRadius: 14, borderWidth: 2, borderColor: INK,
    backgroundColor: 'rgba(255,255,255,0.25)', transform: [{ rotate: '8deg' }],
  },
  question: { color: INK, marginTop: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 },
  pill: {
    height: BUTTON_HEIGHT, borderRadius: BUTTON_HEIGHT / 2, paddingHorizontal: 14,
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: PILL_FILL,
  },
  pillPrimary: { backgroundColor: INK },
});
