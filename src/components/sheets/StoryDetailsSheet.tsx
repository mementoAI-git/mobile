import React, { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import X from 'lucide-react-native/icons/x';
import Users from 'lucide-react-native/icons/users';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { parseTags, useStoryDetailsDraft } from '@/hooks/use-story-details-draft';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP } from '@/features/layout/sheet-safe-area';
import type { IMemory } from '@/types';
import { PublishPrivacySheet } from './PublishPrivacySheet';
import { SheetHeader } from './SheetHeader';
import { SheetTextInput } from './SheetScrollView';

/**
 * Android (and web): edit details from a story's ••• menu (iOS uses a SwiftUI Form,
 * StoryDetailsSheet.ios.tsx): who can see it and its tags. Like every iOS
 * edit sheet, ✓ saves and ✕ (or swiping down) leaves the story as it was.
 */
export function StoryDetailsSheet({ memory, onClose }: { memory: IMemory; onClose?: () => void }) {
  const colors = useThemeColors();
  const draft = useStoryDetailsDraft(memory, onClose);
  const [tagInput, setTagInput] = useState('');
  const commitInput = useCallback(() => { draft.addTags(parseTags(tagInput)); setTagInput(''); }, [draft, tagInput]);
  const changeInput = useCallback((text: string) => {
    if (/[\s,]/.test(text)) { draft.addTags(parseTags(text)); setTagInput(''); } else setTagInput(text);
  }, [draft]);

  return (
    <View style={{ gap: SHEET_GROUP_GAP, paddingHorizontal: 20 }}>
      <SheetHeader
        title="Story details"
        onClose={onClose}
        closeLabel="Close without saving"
        onDone={() => draft.save(tagInput)}
        doneLabel="Save story details"
        doneLoading={draft.isPending}
      />

      <View style={{ gap: SHEET_SECTION_GAP }}>
        <View style={{ gap: 8 }}>
          <Text style={[TYPE.label, { color: colors.textWeak, paddingHorizontal: 4 }]}>Who can see this</Text>
          <TouchableOpacity
            onPress={draft.openAudience}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Who can see this story: ${draft.audienceLabel}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.fillWeak }}
          >
            <Users size={18} color={colors.textBase} strokeWidth={1.8} />
            <Text style={[TYPE.body, { flex: 1, color: colors.textStrong }]} numberOfLines={1}>{draft.audienceLabel}</Text>
            <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
          </TouchableOpacity>
          <Text style={[TYPE.bodySmall, { color: colors.textWeak, paddingHorizontal: 4 }]}>
            Stories stay private unless you choose otherwise.
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[TYPE.label, { color: colors.textWeak, paddingHorizontal: 4 }]}>Tags</Text>
          <View style={{ gap: 10, padding: 12, borderRadius: 14, backgroundColor: colors.fillWeak }}>
            {draft.tags.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {draft.tags.map((tag) => (
                  <View key={tag} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 10, paddingRight: 6, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.fillWeak }}>
                    <Text style={[TYPE.bodySmall, { color: colors.textStrong }]}>{tag}</Text>
                    <TouchableOpacity onPress={() => draft.removeTag(tag)} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Remove tag ${tag}`}>
                      <X size={12} color={colors.textBase} strokeWidth={2.5} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}
            <SheetTextInput
              value={tagInput}
              onChangeText={changeInput}
              onSubmitEditing={commitInput}
              onBlur={commitInput}
              placeholder="Add a tag"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              submitBehavior="submit"
              accessibilityLabel="Add a tag"
              style={[TYPE.input, { color: colors.textStrong, padding: 0, minHeight: 24 }]}
            />
          </View>
        </View>
      </View>

      <PublishPrivacySheet {...draft.privacySheetProps} />
    </View>
  );
}
