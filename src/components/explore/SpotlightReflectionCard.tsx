import React, { useCallback } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import Check from 'lucide-react-native/icons/check';
import { TouchableOpacity } from '@/components/ui/Touchable';
import * as Haptics from '@/lib/haptics';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { getPromptAccent } from '@/features/prompts/prompt-accent';

const PADDING = 22;
const QUESTION_LINES = 4;
/** The label row: the topic on the left, the faces and reply count on the right. */
const TOP_ROW = 26;
const TOP_GAP = 14;

/**
 * The card's height: the label row and up to four lines of question.
 * Fixed, so the card stays still while its question changes.
 */
export const SPOTLIGHT_CARD_HEIGHT = Math.ceil(PADDING * 2 + TOP_ROW + TOP_GAP + QUESTION_LINES * TYPE.spotlightQuestion.lineHeight + 2);

/**
 * The Overview reflection card. It keeps the quiet card fill so "What's on your mind"
 * stays the brightest thing on the page; the colour sits in the topic pill and the
 * question's accent word. Tapping opens the reflection; swiping sideways changes it.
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
  const colors = useThemeColors();
  const accent = getPromptAccent(title);
  const open = useCallback(() => { Haptics.selectionAsync(); onOpen(); }, [onOpen]);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={answered ? 'Answered today. Opens this reflection' : 'Opens this reflection'}
      voiceLabel={false}
      activeOpacity={0.9}
      onPress={open}
      style={styles.card}
    >
      <View style={styles.top}>
        <View style={[styles.topic, { backgroundColor: colors.brandTint }]}>
          <Text numberOfLines={1} style={[TYPE.label, { color: colors.brand }]}>{categoryLabel}</Text>
        </View>
        {answered ? (
          <View style={styles.answered}>
            <Check size={14} color={colors.success} strokeWidth={2.5} />
            <Text style={[TYPE.label, { color: colors.textWeak }]}>Shared today</Text>
          </View>
        ) : typeof replyCount === 'number' ? (
          <View style={styles.replies} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.faces}>
              {avatars.map((source, index) => (
                <Image key={index} source={source} style={[styles.face, { borderColor: colors.strokeWeak }]} />
              ))}
            </View>
            <Text style={[TYPE.label, { color: colors.textWeak }]}>{replyCount.toLocaleString('en-US')}</Text>
          </View>
        ) : null}
      </View>

      <Text numberOfLines={QUESTION_LINES} ellipsizeMode="tail" style={[TYPE.spotlightQuestion, styles.question, { color: colors.textStrong }]}>
        {accent ? (
          <>
            {title.slice(0, accent.start)}
            <Text style={[TYPE.spotlightQuestionAccent, { color: colors.brand }]}>{title.slice(accent.start, accent.end)}</Text>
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
  topic: { flexShrink: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  replies: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  faces: { flexDirection: 'row', paddingLeft: 8 },
  face: { width: 22, height: 22, borderRadius: 11, marginLeft: -8, borderWidth: 1 },
  answered: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  question: { marginTop: TOP_GAP },
});
