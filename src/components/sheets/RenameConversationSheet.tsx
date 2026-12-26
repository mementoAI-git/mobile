import { toast } from '@/components/ui/Toast';
import type { ThemeColors } from '@/constants/tokens';
import { useThemeStyles } from '@/hooks/use-theme-colors';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from '@/lib/haptics';
import { Button, TextInput } from '@/components/ui';
import { TYPE } from '@/constants/typography';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP, getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';
import { useMemory } from '@/hooks/queries/use-memories';
import { useRenameConversation } from '@/hooks/mutations/use-memory-mutations';
import { SheetScrollView, SheetTextInput } from './SheetScrollView';
import { SheetHeader } from './SheetHeader';

/** Longest name the API accepts for a conversation. */
const MAX_TITLE = 200;

interface RenameConversationSheetProps {
  chatId?: string;
  onClose?: () => void;
}

export function RenameConversationSheet({ chatId = '', onClose }: RenameConversationSheetProps) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { data: conversation } = useMemory(chatId);
  const rename = useRenameConversation();
  const currentTitle = conversation?.title?.trim() ?? '';
  // Starts from the current name; null until the member types.
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const value = draft ?? currentTitle;
  const trimmed = value.trim();

  const submit = () => {
    if (!chatId) return;
    if (!trimmed) {
      setError('Enter a name for this conversation.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (trimmed === currentTitle) {
      onClose?.();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setError('');
    rename.mutate(
      { id: chatId, title: trimmed },
      {
        onSuccess: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast('Conversation renamed', 'success');
          onClose?.();
        },
        onError: (err: any) => {
          setError(err?.message ?? 'Couldn’t rename the conversation. Try again.');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        },
      },
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <SheetHeader title="Rename conversation" onClose={() => onClose?.()} style={styles.header} />

      <SheetScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
      >
        <View style={styles.field}>
          <Text style={[TYPE.label, styles.label]}>Name</Text>
          <TextInput
            bordered
            InputComponent={SheetTextInput}
            accessibilityLabel="Conversation name"
            value={value}
            onChangeText={(next) => {
              setDraft(next);
              setError('');
            }}
            placeholder="Name this conversation"
            maxLength={MAX_TITLE}
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        </View>
        {error ? <Text style={[TYPE.metadata, styles.error]}>{error}</Text> : null}
      </SheetScrollView>

      <View style={[styles.actions, { paddingBottom: getSheetActionsBottomPadding(insets.bottom) }]}>
        <Button variant="secondary" size="lg" rounded="full" className="h-14 flex-1" onPress={onClose}>
          Cancel
        </Button>
        <Button
          size="lg"
          rounded="full"
          className="h-14 flex-1"
          loading={rename.isPending}
          disabled={!trimmed}
          onPress={submit}
        >
          Save
        </Button>
      </View>
    </View>
  );
}

const createStyles = (COLORS: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 20 },
    body: {
      paddingHorizontal: 20,
      paddingTop: SHEET_GROUP_GAP,
      paddingBottom: SHEET_GROUP_GAP - 12,
      gap: SHEET_SECTION_GAP,
    },
    field: { gap: 8 },
    label: { color: COLORS.textStrong },
    error: { color: COLORS.error, marginTop: 4 },
    actions: {
      flexDirection: 'row',
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: COLORS.sheet,
    },
  });
