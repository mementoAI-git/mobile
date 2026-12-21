import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import * as Haptics from '@/lib/haptics';
import Share2 from 'lucide-react-native/icons/share-2';
import Link2 from 'lucide-react-native/icons/link-2';
import Bookmark from 'lucide-react-native/icons/bookmark';
import BookmarkX from 'lucide-react-native/icons/bookmark-x';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Trash2 from 'lucide-react-native/icons/trash';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import type { LucideIcon } from 'lucide-react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { TYPE } from '@/constants/typography';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useStoryActions } from '@/hooks/use-story-actions';
import { SHEET_GROUP_GAP, SHEET_SECTION_GAP } from '@/features/layout/sheet-safe-area';
import { DELETE_PERMANENTLY_MESSAGE, MOVE_TO_DELETED_MESSAGE } from '@/features/memories/story-recovery';
import type { IMemory } from '@/types';
import { SheetHeader } from './SheetHeader';

interface Props {
  memory: IMemory;
  /** Closes the sheet; a callback runs once it has finished closing. */
  onClose?: (afterDismiss?: () => void) => void;
}

function Row({ icon: Icon, label, onPress, destructive = false, divider = false, disabled = false }: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  divider?: boolean;
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  const tint = destructive ? colors.error : colors.textStrong;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 16, borderTopWidth: divider ? 1 : 0, borderTopColor: colors.strokeWeak }}
    >
      <Icon size={20} color={destructive ? colors.error : colors.textBase} strokeWidth={1.8} />
      <Text style={[TYPE.body, { color: tint }]}>{label}</Text>
    </TouchableOpacity>
  );
}

/**
 * The story's ••• on Android (iOS uses the system menu, StoryActionsButton.ios.tsx): one
 * grouped tray of quick actions, Edit details (who can see it, tags), and Delete in its
 * own group with a confirmation. A story in Deleted offers Restore and Delete permanently.
 * Nothing here needs saving, so there is no ✓.
 */
export function MemoryActionsSheet({ memory, onClose }: Props) {
  const colors = useThemeColors();
  const close = useCallback((after?: () => void) => onClose?.(after), [onClose]);
  const actions = useStoryActions(memory, { dismissCurrentSheet: (after) => close(after) });
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const share = useCallback(async () => {
    // On 'confirm-public' the sheet is already closing to make way for the confirmation.
    if ((await actions.share()) !== 'confirm-public') close();
  }, [actions, close]);
  const copyLink = useCallback(async () => {
    if ((await actions.copyLink()) !== 'confirm-public') close();
  }, [actions, close]);
  const bookmark = useCallback(() => { actions.bookmark(); close(); }, [actions, close]);
  const discuss = useCallback(() => close(actions.discuss), [actions, close]);
  const editDetails = useCallback(() => close(actions.editDetails), [actions, close]);

  const tray = { borderRadius: 16, backgroundColor: colors.fillWeak, overflow: 'hidden' as const };

  if (confirmingDelete) {
    const permanently = actions.inDeleted;
    const confirmLabel = permanently ? 'Delete permanently' : 'Delete story';
    return (
      <View style={{ gap: SHEET_GROUP_GAP }}>
        <SheetHeader
          title={permanently ? 'Delete this story for good?' : 'Delete this story?'}
          onClose={() => setConfirmingDelete(false)}
          closeLabel="Keep the story"
        />
        <Text style={[TYPE.body, { color: colors.textBase }]}>
          {memory.title?.trim() ? `“${memory.title.trim()}”: ` : ''}{permanently ? DELETE_PERMANENTLY_MESSAGE : MOVE_TO_DELETED_MESSAGE}
        </Text>
        <View style={tray}>
          <TouchableOpacity
            onPress={() => (permanently ? actions.deletePermanently : actions.deleteStory)(() => close())}
            disabled={actions.isDeleting}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center' }}
          >
            {actions.isDeleting ? <ActivityIndicator color={colors.error} /> : <Text style={[TYPE.button, { color: colors.error }]}>{confirmLabel}</Text>}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const askToDelete = () => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); setConfirmingDelete(true); };

  if (actions.inDeleted) {
    return (
      <View style={{ gap: SHEET_GROUP_GAP }}>
        <SheetHeader title={memory.title?.trim() || 'Story options'} onClose={() => close()} closeLabel="Close story options" />
        <View style={{ gap: SHEET_SECTION_GAP }}>
          <View style={tray}>
            <Row icon={RotateCcw} label="Restore story" disabled={actions.isRestoring} onPress={() => actions.restore(() => close())} />
          </View>
          <View style={tray}>
            <Row icon={Trash2} label="Delete permanently" destructive onPress={askToDelete} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: SHEET_GROUP_GAP }}>
      <SheetHeader title={memory.title?.trim() || 'Story options'} onClose={() => close()} closeLabel="Close story options" />
      <View style={{ gap: SHEET_SECTION_GAP }}>
        <View style={tray}>
          <Row icon={Share2} label="Share" onPress={() => { void share(); }} />
          <Row icon={Link2} label="Copy link" onPress={() => { void copyLink(); }} divider />
          <Row icon={actions.bookmarked ? BookmarkX : Bookmark} label={actions.bookmarked ? 'Remove bookmark' : 'Add bookmark'} onPress={bookmark} divider />
        </View>
        <View style={tray}>
          <Row icon={MessageCircle} label="Discuss in chat" onPress={discuss} />
          <Row icon={SlidersHorizontal} label="Edit details" onPress={editDetails} divider />
        </View>
        <View style={tray}>
          <Row icon={Trash2} label="Delete story" destructive onPress={askToDelete} />
        </View>
      </View>
    </View>
  );
}
