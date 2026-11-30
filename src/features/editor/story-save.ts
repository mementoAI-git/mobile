/**
 * Story editor saving. There are no drafts: Done, the close X and leaving the
 * app all save the story itself (created on the first save, updated after).
 */
import { storyHtmlToPlainText } from '@/features/voice-control/story-text';
import { hasMeaningfulStoryBodyContent } from './story-content';

export interface StorySnapshot {
  title: string;
  body: string;
  attachmentIds: string[];
}

export type StorySaveResult =
  | { status: 'empty' }
  | { status: 'unchanged'; id: string }
  | { status: 'created' | 'updated'; id: string };

/** Anything written or attached can be saved; a title is optional. */
export function hasStoryContent({ title, body, attachmentIds }: StorySnapshot): boolean {
  return Boolean(title.trim()) || hasMeaningfulStoryBodyContent(body) || attachmentIds.length > 0;
}

/**
 * What a save compares against the last one. The body is compared as words so
 * the editor's HTML normalising an untouched story doesn't count as an edit.
 */
export function storySaveSignature({ title, body, attachmentIds }: StorySnapshot): string {
  return JSON.stringify([title.trim(), storyHtmlToPlainText(body), attachmentIds]);
}

/** A save that wrote the story, or found it already saved this session. */
export function isSavedStory(result: StorySaveResult): result is Exclude<StorySaveResult, { status: 'empty' }> {
  return result.status !== 'empty' && Boolean(result.id);
}
