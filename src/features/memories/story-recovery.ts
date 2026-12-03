import type { IMemory } from '@/types';

/** How long a deleted story stays in Deleted before it goes for good (API `MEMORY_RECOVERY_MS`). */
export const STORY_RECOVERY_DAYS = 14;

/** Shown when someone deletes a story: it isn't gone yet. */
export const MOVE_TO_DELETED_MESSAGE = `It moves to Deleted, where you can restore it for ${STORY_RECOVERY_DAYS} days.`;

/** Shown before a story in Deleted is removed for good. */
export const DELETE_PERMANENTLY_MESSAGE = 'It’s removed for good, with its photos and recordings. This can’t be undone.';

/** A story already in Deleted: its actions are Restore and Delete permanently. */
export function isInDeleted(memory: Pick<IMemory, 'status'>): boolean {
  return memory.status === 'deleted';
}
