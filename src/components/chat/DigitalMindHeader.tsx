import React, { useCallback, useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable } from '@/components/ui/Touchable';
import { AccountAvatar } from '@/components/ui/AccountAvatar';
import { useAuthStore, useUserStore, useUiStore } from '@/store';
import { useDigitalMindStore } from '@/store/digital-mind.store';
import { normalizeDigitalMind } from '@/features/chat/digital-mind';
import { TYPE } from '@/constants/typography';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';

const HEADER_AVATAR_SIZE = 40;
const USE_LIQUID_GLASS = Platform.OS === 'ios' && (() => {
  try { return isLiquidGlassAvailable(); } catch { return false; }
})();

/**
 * The digital mind, centred at the top of the chat like a Messages conversation: your avatar
 * with the name in a small glass capsule underneath (and a chevron, since tapping it opens
 * the customise sheet).
 */
export function DigitalMindHeader() {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const user = useUserStore(state => state.user);
  const authUser = useAuthStore(state => state.user);
  const account = user ?? authUser;
  const userId = account?._id ?? '';
  const saved = useDigitalMindStore(state => state.profiles[userId]);
  const profile = useMemo(() => normalizeDigitalMind(saved), [saved]);
  const customize = useCallback(() => {
    void Haptics.selectionAsync();
    useUiStore.getState().openSheet('digital-mind', { userId });
  }, [userId]);
  return <Pressable onPress={customize} accessibilityRole="button" accessibilityLabel={`${profile.name}, rename your Memento`}
    style={styles.root}>
    {/* Always your own photo, the same one as the page headers, so it changes when you update it. */}
    <AccountAvatar size={HEADER_AVATAR_SIZE} />
    <View style={[styles.capsule, !USE_LIQUID_GLASS && { backgroundColor: colors.fillWeak }]}>
      {USE_LIQUID_GLASS ? (
        <GlassView pointerEvents="none" glassEffectStyle="regular" colorScheme={scheme} style={[StyleSheet.absoluteFill, styles.capsuleGlass]} />
      ) : null}
      <Text numberOfLines={1} style={[TYPE.bodySmallStrong, styles.name, { color: colors.textStrong }]}>{profile.name}</Text>
      <ChevronRight size={14} color={colors.textWeak} strokeWidth={2.4} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    minHeight: 44,
  },
  // The capsule tucks just under the avatar, as in Messages.
  capsule: {
    marginTop: -4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: 200,
  },
  capsuleGlass: {
    borderRadius: 999,
  },
  name: {
    flexShrink: 1,
  },
});
