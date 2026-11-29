import React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { storyComposerPaperFrame } from '@/features/editor/story-composer-paper';

const ALBUM_LIGHT = require('../../../assets/images/story-composer/album-light.webp');
const ALBUM_DARK = require('../../../assets/images/story-composer/album-dark.webp');
const PAPER_GRAIN = require('../../../assets/images/story-composer/paper-grain.png');

/**
 * The add-story page's album paper, matching web's mobile story composer
 * (`.story-composer-paper`): light or dark artwork by appearance, plus a
 * 10% paper grain on light. Sits behind the page content.
 */
export const StoryComposerBackdrop = React.memo(function StoryComposerBackdrop() {
  const appearance = useResolvedAppearance();
  const colors = useThemeColors();
  const { width, height } = useWindowDimensions();
  const frame = storyComposerPaperFrame(width, height);
  const dark = appearance === 'dark';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image
        testID="story-composer-album"
        source={dark ? ALBUM_DARK : ALBUM_LIGHT}
        resizeMode="stretch"
        style={[styles.paper, frame]}
      />
      {/* Dark modes: a light wash of the page colour deepens the artwork a little, and the
          paper grain stays on top so it still reads as paper. */}
      {dark && <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.canvas, opacity: 0.28 }]} />}
      <Image
        source={PAPER_GRAIN}
        resizeMode="repeat"
        style={[styles.grain, { width, height: frame.height, opacity: dark ? 0.16 : 0.1 }]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  paper: {
    position: 'absolute',
    top: 0,
  },
  grain: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0.1,
  },
});
