import { useCallback } from 'react';
import { Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { toast } from '@/components/ui/Toast';
import { useBookmarkMemory, useDeleteMemory } from '@/hooks/mutations/use-memory-mutations';
import { useShareStoryLink } from '@/hooks/use-share-story-link';
import { publishedPostUrl } from '@/lib/env';
import { useUiStore } from '@/store';
import type { IMemory } from '@/types';
import type { DismissCurrentSheet } from '@/features/memories/share-story';

/**
 * What a story's ••• offers: share, copy link, bookmark, edit details, delete. The iOS
 * menu (StoryActionsButton) and the Android sheet (MemoryActionsSheet) share these.
 * From inside a sheet pass its close as `dismissCurrentSheet`, so a "make it public
 * first?" confirmation opens once the sheet has gone.
 */
export function useStoryActions(memory: IMemory, { dismissCurrentSheet, onDeleted }: {
  dismissCurrentSheet?: DismissCurrentSheet;
  /** After the story is deleted (the story page leaves itself). */
  onDeleted?: () => void;
} = {}) {
  const shareStoryLink = useShareStoryLink();
  const { mutate: toggleBookmark } = useBookmarkMemory();
  const { mutate: deleteMemory, isPending: isDeleting } = useDeleteMemory();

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

  /** Who can see it and its tags, in the Story details sheet (✓ saves, ✕ discards). */
  const editDetails = useCallback(() => {
    void Haptics.selectionAsync();
    useUiStore.getState().openSheet('memory-details', { memory });
  }, [memory]);

  /** Deletes straight away: callers confirm first. */
  const deleteStory = useCallback((onSettled?: () => void) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    deleteMemory(memory._id, {
      onSuccess: () => {
        toast('Story deleted.', 'success');
        onDeleted?.();
      },
      onError: () => toast('Could not delete story', 'error'),
      onSettled: () => onSettled?.(),
    });
  }, [deleteMemory, memory._id, onDeleted]);

  return { share, copyLink, bookmark, editDetails, deleteStory, isDeleting, bookmarked: !!memory.bookmarked };
}
