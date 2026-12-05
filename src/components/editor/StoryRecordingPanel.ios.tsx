import React from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { Button, Capsule, HStack, Host, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  background,
  buttonStyle,
  contentShape,
  font,
  foregroundStyle,
  frame,
  glassEffect,
  monospacedDigit,
  padding,
  shapes,
  symbolEffect,
} from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { formatRecordingTime } from '@/features/recording/recording-time';
import { StoryRecordingPanel as BaseStoryRecordingPanel } from './StoryRecordingPanel.base';

const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;
const PANEL_HEIGHT = 72;
const BUTTON = 44;
/** Waveform bars: 3pt wide, 4–24pt tall. */
const BAR_WIDTH = 3;
const BAR_MIN = 4;
const BAR_RANGE = 20;
/** SwiftUI's .infinity for frame(maxWidth:) (the bridge can't send Infinity). */
const FILL = 10000;

type Props = { seconds: number; levels: number[]; starting?: boolean; onCancel: () => void; onStop: () => void };

/**
 * iOS 26: the dictation panel as SwiftUI, in the editor toolbar's Liquid Glass. Cancel on
 * the left, a pulsing red dot with the time over a live waveform in the middle, and Stop
 * (brand) on the right, like Notes' audio recorder. Earlier iOS keeps the RN panel.
 */
export function StoryRecordingPanel(props: Props) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  if (!HAS_LIQUID_GLASS) return <BaseStoryRecordingPanel {...props} />;
  const { seconds, levels, starting = false, onCancel, onStop } = props;
  return (
    <View style={{ marginHorizontal: 16, marginBottom: 8 }}>
      <Host colorScheme={scheme} style={{ height: PANEL_HEIGHT }}>
        <HStack
          spacing={12}
          modifiers={[
            padding({ horizontal: 14 }),
            frame({ height: PANEL_HEIGHT }),
            glassEffect({ glass: { variant: 'regular' }, shape: 'capsule' }),
          ]}
        >
          <Button
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onCancel();
            }}
            modifiers={[
              buttonStyle('plain'),
              frame({ width: BUTTON, height: BUTTON }),
              contentShape(shapes.circle()),
              background(colors.fillWeak, shapes.circle()),
              accessibilityLabel('Discard dictation'),
            ]}
          >
            <Image systemName="xmark" size={17} color={colors.textStrong} />
          </Button>

          {/* Fills the space between Cancel and Stop, so the waveform runs the full width. */}
          <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: FILL, alignment: 'leading' })]}>
            <HStack spacing={6}>
              {starting ? (
                <ProgressView />
              ) : (
                <Image
                  systemName="circle.fill"
                  size={9}
                  color={colors.error}
                  modifiers={[symbolEffect({ effect: 'pulse' })]}
                />
              )}
              <Text modifiers={[font({ size: 15, weight: 'semibold', design: 'rounded' }), foregroundStyle(colors.textStrong)]}>
                {starting ? 'Starting…' : 'Recording'}
              </Text>
              {/* The time sits right beside the label. */}
              <Text modifiers={[font({ size: 15, weight: 'medium', design: 'rounded' }), monospacedDigit(), foregroundStyle(colors.textBase)]}>
                {formatRecordingTime(seconds)}
              </Text>
              <Spacer />
            </HStack>
            {/* Each bar is centred in an equal share of the width, so the bars spread edge to edge. */}
            <HStack spacing={0} modifiers={[frame({ maxWidth: FILL, height: BAR_MIN + BAR_RANGE })]}>
              {levels.map((level, index) => (
                <Capsule
                  // Bars shift left as new levels arrive; position is the identity.
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                  modifiers={[
                    frame({ width: BAR_WIDTH, height: BAR_MIN + Math.min(1, Math.max(0, level)) * BAR_RANGE }),
                    foregroundStyle(colors.textWeak),
                    frame({ maxWidth: FILL }),
                  ]}
                />
              ))}
            </HStack>
          </VStack>

          <Button
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              onStop();
            }}
            modifiers={[
              buttonStyle('plain'),
              frame({ width: BUTTON, height: BUTTON }),
              contentShape(shapes.circle()),
              background(colors.brand, shapes.circle()),
              accessibilityLabel('Finish dictation'),
            ]}
          >
            <Image systemName="stop.fill" size={15} color={colors.textInverse} />
          </Button>
        </HStack>
      </Host>
    </View>
  );
}
