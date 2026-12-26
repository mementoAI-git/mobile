import { useCallback } from 'react';
import { Share } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from '@/lib/haptics';
import { toast } from '@/components/ui/Toast';
import { useBookmarkMemory, useDeleteMemory, usePermanentlyDeleteMemory, useRestoreMemory } from '@/hooks/mutations/use-memory-mutations';
import { isInDeleted, STORY_RECOVERY_DAYS } from '@/features/memories/story-recovery';
import { discussStoryText } from '@/features/memories/discuss-story';
import { useShareStoryLink } from '@/hooks/use-share-story-link';
import { publishedPostUrl } from '@/lib/env';
import { useUiStore } from '@/store';
import type { IMemory } from '@/types';
import type { DismissCurrentSheet } from '@/features/memories/share-story';

/**
 * What a story's ••• offers: share, copy link, bookmark, discuss in chat, edit details, delete (to Deleted).
 * A story already in Deleted offers Restore and Delete permanently instead. The iOS
 * menu (StoryActionsButton) and the Android sheet (MemoryActionsSheet) share these.
 * From inside a sheet pass its close as `dismissCurrentSheet`, so a "make it public
 * first?" confirmation opens once the sheet has gone.
 */
export function useStoryActions(memory: IMemory, { dismissCurrentSheet, onDeleted }: {
  dismissCurrentSheet?: DismissCurrentSheet;
  /** After the story is deleted (the story page leaves itself). */
  onDeleted?: () => void;
} = {}) {
  const router = useRouter();
  const shareStoryLink = useShareStoryLink();
  const { mutate: toggleBookmark } = useBookmarkMemory();
  const { mutate: deleteMemory, isPending: isMovingToDeleted } = useDeleteMemory();
  const { mutate: purgeMemory, isPending: isPurging } = usePermanentlyDeleteMemory();
  const { mutate: restoreMemory, isPending: isRestoring } = useRestoreMemory();

  const share = useCallback(async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    return shareStoryLink(memory._id, async () => {
      try {
        await Share.share({ message: `${memory.title || 'Check out my story'}\n\n${publishedPostUrl(memory._id)}` });
      } catch {
        toast('We couldn’t share this story. Please try again.', 'error');
      }
    }, dismissCurrentSheet);
  }, [dismissCurrentSheet, memory._id, memory.title, shareStoryLink]);

  const copyLink = useCallback(async () => {
    void Haptics.selectionAsync();
    // Same check as Share: a private story's link would not open for anyone.
    return shareStoryLink(memory._id, async () => {
      try {
        await Clipboard.setStringAsync(publishedPostUrl(memory._id));
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast('Link copied', 'success');
      } catch {
        toast('We couldn’t copy the link. Please try again.', 'error');
      }
    }, dismissCurrentSheet);
  }, [dismissCurrentSheet, memory._id, shareStoryLink]);

  const bookmark = useCallback(() => {
    void Haptics.selectionAsync();
    toggleBookmark({ id: memory._id, bookmarked: !!memory.bookmarked });
  }, [memory._id, memory.bookmarked, toggleBookmark]);

  /** Opens Chat, where your Memento opens with what stood out in the story. */
  const discuss = useCallback(() => {
    void Haptics.selectionAsync();
    const discussText = discussStoryText(memory);
    if (!discussText) {
      toast('Add some words to this story first.', 'info');
      return;
    }
    router.push({ pathname: '/(tabs)/chat', params: { openerStory: memory._id, discussId: `${memory._id}-${Date.now()}` } });
  }, [memory, router]);

  /** Who can see it and its tags, in the Story details sheet (✓ saves, ✕ discards). */
  const editDetails = useCallback(() => {
    void Haptics.selectionAsync();
    useUiStore.getState().openSheet('memory-details', { memory });
  }, [memory]);

  /** Moves the story to Deleted straight away: callers confirm first. */
  const deleteStory = useCallback((onSettled?: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    deleteMemory(memory._id, {
      onSuccess: () => {
        toast(`Moved to Deleted. You can restore it for ${STORY_RECOVERY_DAYS} days.`, 'success');
        onDeleted?.();
      },
      onError: () => toast('We couldn’t delete this story. Please try again.', 'error'),
      onSettled: () => onSettled?.(),
    });
  }, [deleteMemory, memory._id, onDeleted]);

  /** A story in Deleted, removed for good straight away: callers confirm first. */
  const deletePermanently = useCallback((onSettled?: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    purgeMemory(memory._id, {
      onSuccess: () => {
        toast('Story deleted for good.', 'success');
        onDeleted?.();
      },
      onError: () => toast('We couldn’t delete this story. Please try again.', 'error'),
      onSettled: () => onSettled?.(),
    });
  }, [purgeMemory, memory._id, onDeleted]);

  /** Brings a story in Deleted back to My Stories. */
  const restore = useCallback((onSettled?: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    restoreMemory(memory._id, {
      onSuccess: () => toast('Story restored.', 'success'),
      onError: () => toast('We couldn’t restore this story. It may have been deleted for good.', 'error'),
      onSettled: () => onSettled?.(),
    });
  }, [restoreMemory, memory._id]);

  return {
    share,
    copyLink,
    bookmark,
    discuss,
    editDetails,
    deleteStory,
    deletePermanently,
    restore,
    inDeleted: isInDeleted(memory),
    isDeleting: isMovingToDeleted || isPurging,
    isRestoring,
    bookmarked: !!memory.bookmarked,
  };
}
