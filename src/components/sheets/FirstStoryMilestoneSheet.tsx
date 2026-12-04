import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import Copy from 'lucide-react-native/icons/copy';
import Check from 'lucide-react-native/icons/check';
import * as Haptics from '@/lib/haptics';
import { Button, toast } from '@/components/ui';
import { Confetti } from '@/components/ui/Confetti';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SuccessRays } from '@/components/editor/SuccessRays';
import { TYPE } from '@/constants/typography';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { useShareStoryLink } from '@/hooks/use-share-story-link';
import { publishedPostUrl } from '@/lib/env';
import { PUBLISH_SUCCESS_ASSETS } from '@/features/editor/publish-success-assets';
import { createPublishSuccessActions, type StorySharePlatform } from '@/features/editor/publish-success-actions';
import { SHEET_GROUP_GAP } from '@/features/layout/sheet-safe-area';
import { SheetActions, SHEET_FILL } from './SheetActions';
import { SheetHeader } from './SheetHeader';
import { SheetScrollView } from './SheetScrollView';

const successActions = createPublishSuccessActions({
  copyText: (text) => Clipboard.setStringAsync(text),
  openURL: (url) => Linking.openURL(url),
  notifyError: (message) => toast(message, 'error'),
});

const SOCIAL: { id: StorySharePlatform; label: string }[] = [
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'x', label: 'X' },
];

/** The surfer illustration's design size (Figma), scaled to the sheet. */
const ART_WIDTH = 361;
const ART_HEIGHT = 300;
/** The sheet's side gutters (native sheets pad 20pt each side). */
const SHEET_GUTTERS = 40;

interface FirstStoryMilestoneSheetProps {
  memoryId: string;
  title?: string;
  onClose?: (afterDismiss?: () => void) => void;
}

/**
 * The first-story celebration, once per account: confetti over the old publish-success
 * artwork (surfer, clouds and planet on the rays), a short title, then the success page's
 * share card (copy the link, or share to LinkedIn, Facebook, Instagram or X) and Done /
 * New story at the bottom. Links go through useShareStoryLink, so a private story
 * is only shared once the person agrees to make its link work.
 */
export function FirstStoryMilestoneSheet({ memoryId, onClose }: FirstStoryMilestoneSheetProps) {
  const colors = useThemeColors();
  const dark = useResolvedAppearance() === 'dark';
  const { width } = useWindowDimensions();
  const shareStoryLink = useShareStoryLink();
  const shareUrl = publishedPostUrl(memoryId);
  const [copied, setCopied] = useState(false);
  const mounted = useRef(true);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return () => { mounted.current = false; clearTimeout(copyTimer.current); };
  }, []);

  const close = useCallback(() => onClose?.(), [onClose]);

  const copyLink = useCallback(async () => {
    const didCopy = await successActions.copy(shareUrl);
    if (!didCopy) return;
    // The make-public confirmation may have replaced this sheet: say it with a toast then.
    if (!mounted.current) { toast('Link copied', 'success'); return; }
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => { if (mounted.current) setCopied(false); }, 2000);
  }, [shareUrl]);

  const handleCopy = useCallback(() => {
    void Haptics.selectionAsync();
    void shareStoryLink(memoryId, copyLink, onClose);
  }, [copyLink, memoryId, onClose, shareStoryLink]);

  const handleSocial = useCallback((platform: StorySharePlatform) => {
    void Haptics.selectionAsync();
    void shareStoryLink(memoryId, async () => { await successActions.share(platform, shareUrl); }, onClose);
  }, [memoryId, onClose, shareStoryLink, shareUrl]);

  const handleAddAnother = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onClose?.(() => router.push({ pathname: '/editor', params: { mode: 'story' } }));
  }, [onClose]);

  const artScale = Math.min((width - SHEET_GUTTERS) / ART_WIDTH, 1);

  return (
    // No clipping here: the rays and glow run into the sheet's side padding, and the sheet's
    // own rounded edge clips them.
    <View style={SHEET_FILL}>
      {/* The success page's rays and glow behind everything, then the confetti over it all. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { left: -SHEET_GUTTERS / 2, right: -SHEET_GUTTERS / 2 }]}>
        <SuccessRays width={width} />
        <View style={{ position: 'absolute', top: -60, left: (width - 451.354) / 2 }}>
          <SvgXml xml={dark ? PUBLISH_SUCCESS_ASSETS.glowDark : PUBLISH_SUCCESS_ASSETS.glow} />
        </View>
      </View>

      <SheetHeader title="" onClose={close} closeLabel="Close" />

      <SheetScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ ...SHEET_FILL, gap: SHEET_GROUP_GAP }}>
        <View style={{ alignItems: 'center', gap: 8 }}>
          {/* The surfer, clouds and planet, as on the old publish-success page. */}
          <View style={{ height: ART_HEIGHT * artScale * 0.82, width: '100%', alignItems: 'center' }}>
            <View style={{ width: ART_WIDTH, height: ART_HEIGHT, transform: [{ scale: artScale }, { translateY: -24 }], transformOrigin: 'top center' }}>
              <View style={{ position: 'absolute', left: 50.23, top: 65.13, width: 49.852, height: 49.852, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '14.22deg' }] }}>
                <SvgXml xml={PUBLISH_SUCCESS_ASSETS.planet} />
              </View>
              <View style={{ position: 'absolute', left: 180.5, top: 39.47 }}><SvgXml xml={PUBLISH_SUCCESS_ASSETS.smallCloud} /></View>
              <View style={{ position: 'absolute', left: 213.74, top: 24.53 }}><SvgXml xml={PUBLISH_SUCCESS_ASSETS.bigCloud} /></View>
              <View style={{ position: 'absolute', left: 90, top: 91.81 }}><SvgXml xml={PUBLISH_SUCCESS_ASSETS.surfer} /></View>
            </View>
          </View>
          <Text accessibilityRole="header" style={[TYPE.screenTitle, { color: colors.textStrong, textAlign: 'center' }]}>
            Your first story is saved
          </Text>
          <Text style={[TYPE.body, { color: colors.textBase, textAlign: 'center' }]}>
            Share it with someone who would love to read it.
          </Text>
        </View>

        {/* The success page's share card. */}
        <View style={{ backgroundColor: colors.fillWeak, borderRadius: 20, padding: 16, gap: 16 }}>
          <Text style={[TYPE.bodySmall, { color: colors.textStrong }]}>Share this story with friends</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.strokeWeak, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.fillWeaker }}>
            <Text numberOfLines={1} style={[TYPE.body, { flex: 1, minWidth: 0, color: colors.textStrong, paddingHorizontal: 12, paddingVertical: 10 }]}>
              {shareUrl}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Copy story link"
              onPress={handleCopy}
              style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, borderLeftWidth: 1, borderLeftColor: colors.strokeWeak, paddingHorizontal: 16 }}
            >
              {copied ? <Check size={20} color={colors.success} /> : <Copy size={20} color={colors.brand} />}
              <Text style={[TYPE.buttonSmall, { color: copied ? colors.success : colors.brand }]}>{copied ? 'Copied' : 'Copy'}</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.strokeWeak }} />
            <Text style={[TYPE.metadata, { color: colors.textWeak }]}>Or share on social media</Text>
            <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.strokeWeak }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 22, justifyContent: 'center' }}>
            {SOCIAL.map(({ id, label }) => (
              <TouchableOpacity
                key={id}
                accessibilityRole="button"
                accessibilityLabel={`Share on ${label}`}
                onPress={() => handleSocial(id)}
                style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.fillWeak, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                  <SvgXml xml={PUBLISH_SUCCESS_ASSETS[id].replaceAll('fill="white"', `fill="${colors.textStrong}"`)} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <SheetActions style={{ flexDirection: 'row', gap: 12 }}>
          <Button variant="secondary" rounded="full" size="lg" style={{ flex: 0.45 }} onPress={close}>
            Done
          </Button>
          <Button variant="primary" rounded="full" size="lg" style={{ flex: 0.55 }} onPress={handleAddAnother}>
            New story
          </Button>
        </SheetActions>
      </SheetScrollView>

      <Confetti />
    </View>
  );
}
