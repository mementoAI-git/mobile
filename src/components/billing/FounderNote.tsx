/**
 * A short letter under the plans, the same words as web `founder-note.tsx`:
 * thanks first, then what a membership is for.
 */
import React from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { useThemeStyles } from '@/hooks/use-theme-colors';
import { useUserStore } from '@/store';

const PORTRAIT = require('../../../assets/images/team/wisdom-augustine.webp');

/** `member`: already on a paid plan, so there is nothing left to consider. */
export function FounderNote({ member }: { member: boolean }) {
  const styles = useThemeStyles(createStyles);
  const name = useUserStore((s) => (s.user?.nickname || s.user?.first_name)?.trim());

  return (
    <View style={styles.card}>
      <Text style={styles.body}>Hi {name || 'there'},</Text>
      <Text style={styles.body}>
        {member
          ? 'Thank you for being a member. We hope Pro feels like'
          : 'Thank you for considering Pro. We hope it becomes'}{' '}
        an investment in the small moments you’ll be glad you kept.
      </Text>
      <Text style={styles.body}>
        Your support also helps us keep improving Memento, and we don’t take that lightly.
      </Text>
      <View style={styles.signature}>
        {/* Decorative: the name is right beside it. */}
        <Image source={PORTRAIT} style={styles.portrait} contentFit="cover" accessible={false} />
        <View style={styles.signatureText}>
          <Text style={styles.name}>Wisdom Augustine</Text>
          <Text style={styles.role}>Co-Founder & Product Designer</Text>
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => ({
  // Shaped like the plan cards above it.
  card: {
    gap: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.strokeWeak,
    backgroundColor: colors.fillWeak,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  body: { ...TYPE.body, color: colors.textStrong },
  signature: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 14, marginTop: 8 },
  portrait: { width: 56, height: 56, borderRadius: 28 },
  signatureText: { flex: 1, gap: 2 },
  name: { ...TYPE.sectionTitleWeak, color: colors.textStrong },
  role: { ...TYPE.bodySmall, color: colors.textBase },
});
