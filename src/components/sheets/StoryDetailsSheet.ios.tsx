import React, { useCallback, useRef } from 'react';
import { View } from 'react-native';
import {
  Button,
  Form,
  HStack,
  Host,
  Image,
  Section,
  Spacer,
  SwipeActions,
  Text,
  TextField,
  type TextFieldRef,
} from '@expo/ui/swift-ui';
import {
  autocorrectionDisabled,
  foregroundStyle,
  onSubmit,
  scrollContentBackground,
  submitLabel,
  textInputAutocapitalization,
} from '@expo/ui/swift-ui/modifiers';
import { NativeSheetHeader } from '@/components/ui/NativeSheetHeader';
import { useResolvedAppearance, useThemeColors } from '@/hooks/use-theme-colors';
import { parseTags, useStoryDetailsDraft } from '@/hooks/use-story-details-draft';
import type { IMemory } from '@/types';
import { PublishPrivacySheet } from './PublishPrivacySheet';

/**
 * iOS: Story details as a SwiftUI Form, the system edit-sheet layout. Inset-grouped
 * sections with headers and footers; "Visible to" is a navigation-style row (value and
 * chevron) that opens the audience picker; each tag is a row (swipe left to remove)
 * above an "Add a tag" field. ✓ saves, ✕ discards.
 */
export function StoryDetailsSheet({ memory, onClose }: { memory: IMemory; onClose?: () => void }) {
  const colors = useThemeColors();
  const scheme = useResolvedAppearance() === 'light' ? 'light' : 'dark';
  const draft = useStoryDetailsDraft(memory, onClose);
  const field = useRef<TextFieldRef>(null);
  const typed = useRef('');

  const commit = useCallback(() => {
    draft.addTags(parseTags(typed.current));
    typed.current = '';
    void field.current?.clear();
  }, [draft]);
  const change = useCallback((text: string) => {
    typed.current = text;
    if (/[\s,]/.test(text)) commit();
  }, [commit]);

  return (
    <View style={{ flex: 1 }}>
      <NativeSheetHeader
        title="Story details"
        onClose={onClose}
        closeLabel="Close without saving"
        onConfirm={() => draft.save(typed.current)}
        confirmLabel="Save story details"
        confirming={draft.isPending}
      />
      <Host colorScheme={scheme} style={{ flex: 1 }}>
        <Form modifiers={[scrollContentBackground('hidden')]}>
          <Section title="Who can see this" footer={<Text>Stories stay private unless you choose otherwise.</Text>}>
            <Button onPress={draft.openAudience}>
              <HStack spacing={12}>
                <Image systemName="person.2" color={colors.brand} />
                <Text modifiers={[foregroundStyle(colors.textStrong)]}>Visible to</Text>
                <Spacer />
                <Text modifiers={[foregroundStyle(colors.textWeak)]}>{draft.audienceLabel}</Text>
                <Image systemName="chevron.right" size={13} color={colors.textMuted} />
              </HStack>
            </Button>
          </Section>
          <Section
            title="Tags"
            footer={draft.tags.length ? <Text>Swipe left on a tag to remove it.</Text> : undefined}
          >
            {draft.tags.map((tag) => (
              <SwipeActions key={tag}>
                <Text modifiers={[foregroundStyle(colors.textStrong)]}>{tag}</Text>
                <SwipeActions.Actions edge="trailing">
                  <Button role="destructive" label="Remove" systemImage="trash" onPress={() => draft.removeTag(tag)} />
                </SwipeActions.Actions>
              </SwipeActions>
            ))}
            <TextField
              ref={field}
              placeholder="Add a tag"
              onTextChange={change}
              modifiers={[onSubmit(commit), submitLabel('done'), textInputAutocapitalization('never'), autocorrectionDisabled()]}
            />
          </Section>
        </Form>
      </Host>
      <PublishPrivacySheet {...draft.privacySheetProps} />
    </View>
  );
}
