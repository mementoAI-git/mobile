import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import { Button, ConfirmationDialog, Host, Image, Menu, Section, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel as a11yLabel, background as backgroundModifier, font, foregroundStyle, frame, glassEffect, padding, shapes } from '@expo/ui/swift-ui/modifiers';
import { useResolvedAppearance } from '@/hooks/use-theme-colors';
import { useStoryActions } from '@/hooks/use-story-actions';
import { toSwiftColor } from '@/lib/swift-color';
import { DELETE_PERMANENTLY_MESSAGE, MOVE_TO_DELETED_MESSAGE } from '@/features/memories/story-recovery';
import { STORY_ACTIONS_TAP_SIZE, type StoryActionsButtonProps } from './StoryActionsButton.types';

const HAS_LIQUID_GLASS = parseFloat(String(Platform.Version)) >= 26;
// Room for the glass rim and shadow, which draw just outside the circle.
const GLASS_BLEED = 8;

/**
 * iOS: the story's ••• is the system menu, as in Photos and Notes. Share, Copy Link and
 * Bookmark act in one tap; Discuss in Chat sends the story to your Memento; Edit Details… opens the Story details sheet; Delete Story
 * asks first in the system confirmation dialog, anchored to the button. A story in
 * Deleted offers Restore Story and Delete Permanently instead.
 */
export function StoryActionsButton({
  memory, accessibilityLabel, size = 32, iconColor, background, glass = false, style, className, onDeleted,
}: StoryActionsButtonProps) {
  const onGlass = glass && HAS_LIQUID_GLASS;
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const actions = useStoryActions(memory, { onDeleted });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const tap = Math.max(size, STORY_ACTIONS_TAP_SIZE);
  // Bare glyphs (no circle) use the toolbar size; in a circle, about half its diameter.
  const glyph = background ? Math.max(13, Math.min(17, Math.round(size * 0.47))) : 17;
  const bleed = onGlass ? GLASS_BLEED : (tap - size) / 2;
  const title = memory.title?.trim();
  const permanently = actions.inDeleted;
  const askToDelete = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setConfirmingDelete(true);
  };

  return (
    // The tap area is 44pt; the margin keeps the visible circle where the old button sat.
    <View style={style} className={className} pointerEvents="box-none">
      <Host matchContents colorScheme={scheme} style={{ margin: -bleed }}>
        <ConfirmationDialog
          title={permanently
            ? (title ? `Delete “${title}” for good?` : 'Delete this story for good?')
            : (title ? `Delete “${title}”?` : 'Delete this story?')}
          titleVisibility="visible"
          isPresented={confirmingDelete}
          onIsPresentedChange={setConfirmingDelete}
        >
          <ConfirmationDialog.Trigger>
            <Menu
              modifiers={[a11yLabel(accessibilityLabel)]}
              label={(
                <Image
                  // iOS menus use the horizontal ellipsis everywhere (Style B's ⋮ included),
                  // semibold at about half the circle, as on Photos' overlay buttons.
                  systemName="ellipsis"
                  modifiers={onGlass ? [
                    // Apple's toolbar button: 44pt glass circle, 17pt medium glyph.
                    font({ size: 17, weight: 'medium' }),
                    foregroundStyle(iconColor),
                    frame({ width: STORY_ACTIONS_TAP_SIZE, height: STORY_ACTIONS_TAP_SIZE }),
                    glassEffect({ glass: { variant: 'regular', interactive: true }, shape: 'circle' }),
                    padding({ all: GLASS_BLEED }),
                  ] : [
                    font({ size: glyph, weight: 'semibold' }),
                    foregroundStyle(iconColor),
                    frame({ width: size, height: size }),
                    ...(background ? [backgroundModifier(toSwiftColor(background), shapes.circle())] : []),
                    frame({ width: tap, height: tap }),
                  ]}
                />
              )}
            >
              {permanently ? (
                <>
                  <Section>
                    <Button label="Restore Story" systemImage="arrow.uturn.backward" onPress={() => actions.restore()} />
                  </Section>
                  <Section>
                    <Button role="destructive" label="Delete Permanently" systemImage="trash" onPress={askToDelete} />
                  </Section>
                </>
              ) : (
                <>
                  <Section>
                    <Button label="Share" systemImage="square.and.arrow.up" onPress={() => { void actions.share(); }} />
                    <Button label="Copy Link" systemImage="link" onPress={() => { void actions.copyLink(); }} />
                    <Button
                      label={actions.bookmarked ? 'Remove Bookmark' : 'Add Bookmark'}
                      systemImage={actions.bookmarked ? 'bookmark.slash' : 'bookmark'}
                      onPress={actions.bookmark}
                    />
                  </Section>
                  <Section>
                    <Button label="Discuss in Chat" systemImage="bubble.left" onPress={actions.discuss} />
                    <Button label="Edit Details…" systemImage="slider.horizontal.3" onPress={actions.editDetails} />
                  </Section>
                  <Section>
                    <Button role="destructive" label="Delete Story" systemImage="trash" onPress={askToDelete} />
                  </Section>
                </>
              )}
            </Menu>
          </ConfirmationDialog.Trigger>
          <ConfirmationDialog.Actions>
            <Button
              role="destructive"
              label={permanently ? 'Delete Permanently' : 'Delete Story'}
              onPress={() => { setConfirmingDelete(false); (permanently ? actions.deletePermanently : actions.deleteStory)(); }}
            />
            <Button role="cancel" label="Cancel" onPress={() => setConfirmingDelete(false)} />
          </ConfirmationDialog.Actions>
          <ConfirmationDialog.Message>
            <Text>{permanently ? DELETE_PERMANENTLY_MESSAGE : MOVE_TO_DELETED_MESSAGE}</Text>
          </ConfirmationDialog.Message>
        </ConfirmationDialog>
      </Host>
    </View>
  );
}
