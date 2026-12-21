import type { IMemory } from '@/types';
import { stripHtml } from './strip-html';

/** The message "Discuss in Chat" sends, as on web: the title, then the words, paragraphs kept. */
export function discussStoryText(memory: Pick<IMemory, 'title' | 'body'>): string {
  const paragraphs = (memory.body ?? '')
    .split(/<\/(?:p|div|li|h[1-6]|blockquote)>|<br\s*\/?>|\n/i)
    // Inline tags go first, so "<b>everyone</b>." doesn't gain a space.
    .map((block) => stripHtml(block.replace(/<[^>]+>/g, '')))
    .filter(Boolean);
  return [memory.title?.trim(), paragraphs.join('\n')].filter(Boolean).join('\n\n');
}
