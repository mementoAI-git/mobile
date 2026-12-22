import React, { useCallback } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import * as Haptics from '@/lib/haptics';
import { TYPE } from '@/constants/typography';
import { getPromptAccent } from '@/features/prompts/prompt-accent';

const INK = '#FFFFFF';
const INK_SOFT = 'rgba(255,255,255,0.78)';
const ACCENT = '#FFE2CC';
const PADDING = 22;
const QUESTION_LINES = 4;
/** The label row: the topic on the left, the faces and reply count on the right. */
const TOP_ROW = 24;
const TOP_GAP = 14;

/**
 * The card's height: the label row and up to four lines of question.
 * Fixed, so the card stays still while its question changes.
 */
export const SPOTLIGHT_CARD_HEIGHT = Math.ceil(PADDING * 2 + TOP_ROW + TOP_GAP + QUESTION_LINES * TYPE.spotlightQuestion.lineHeight);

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
 * The Overview reflection card: the question on a bright card, with who else replied
 * beside the topic. Tapping opens the reflection; swiping sideways changes the question.
 */
export const SpotlightReflectionCard = React.memo(function SpotlightReflectionCard({
  title, categoryLabel, answered, replyCount, avatars, onOpen,
}: {
  title: string;
  categoryLabel: string;
  answered: boolean;
  replyCount?: number;
  avatars: ImageSourcePropType[];
  onOpen: () => void;
}) {
  const accent = getPromptAccent(title);
  const open = useCallback(() => { Haptics.selectionAsync(); onOpen(); }, [onOpen]);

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

      <Text numberOfLines={QUESTION_LINES} ellipsizeMode="tail" style={[TYPE.spotlightQuestion, styles.question]}>
        {accent ? (
          <>
            {title.slice(0, accent.start)}
            <Text style={[TYPE.spotlightQuestionAccent, { color: ACCENT }]}>{title.slice(accent.start, accent.end)}</Text>
            {title.slice(accent.end)}
          </>
        ) : title}
      </Text>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, padding: PADDING },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, height: TOP_ROW },
  label: { color: INK_SOFT, flexShrink: 1 },
  replies: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  faces: { flexDirection: 'row', paddingLeft: 8 },
  face: { width: 20, height: 20, borderRadius: 10, marginLeft: -8, borderWidth: 1.5, borderColor: '#E5733A' },
  answered: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  question: { color: INK, marginTop: TOP_GAP },
});
