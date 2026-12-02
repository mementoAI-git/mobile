import { describe, expect, test } from 'bun:test';
import { DELETE_PERMANENTLY_MESSAGE, isInDeleted, MOVE_TO_DELETED_MESSAGE, STORY_RECOVERY_DAYS } from './story-recovery';

describe('story recovery', () => {
  test('deleted stories can be restored for 14 days, as the API keeps them', () => {
    expect(STORY_RECOVERY_DAYS).toBe(14);
    expect(MOVE_TO_DELETED_MESSAGE).toBe('It moves to Deleted, where you can restore it for 14 days.');
    expect(MOVE_TO_DELETED_MESSAGE).not.toContain('undone');
  });

  test('only deleting from Deleted is final', () => {
    expect(DELETE_PERMANENTLY_MESSAGE).toContain('can’t be undone');
  });

  test('knows a story in Deleted from a saved one', () => {
    expect(isInDeleted({ status: 'deleted' })).toBe(true);
    expect(isInDeleted({ status: 'save' })).toBe(false);
  });
});
