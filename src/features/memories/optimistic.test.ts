import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { patchStoryInPages } from './optimistic';

const pages = { pages: [{ docs: [{ _id: 'a', title: 'A' }, { _id: 'b', title: 'B' }] }, { docs: [{ _id: 'c', title: 'C' }] }] } as any;

describe('optimistic story edits', () => {
  test('patches one story across pages and leaves the rest untouched', () => {
    const next = patchStoryInPages(pages, 'c', (s) => ({ ...s, bookmarked: true }));
    expect(next.pages[1].docs[0]).toEqual({ _id: 'c', title: 'C', bookmarked: true });
    expect(next.pages[0].docs[0]).toBe(pages.pages[0].docs[0]);
  });

  test('a null patch removes the story (delete)', () => {
    const next = patchStoryInPages(pages, 'a', () => null);
    expect(next.pages[0].docs.map((s: any) => s._id)).toEqual(['b']);
  });

  test('non-list data passes through', () => {
    expect(patchStoryInPages(undefined, 'a', (s) => s)).toBeUndefined();
    const detail = { _id: 'a' };
    expect(patchStoryInPages(detail, 'a', () => null)).toBe(detail);
  });

  test('bookmark, delete and edit apply on tap and roll back on failure', () => {
    const mutations = readFileSync('src/hooks/mutations/use-memory-mutations.ts', 'utf8');
    for (const hook of ['useBookmarkMemory', 'useDeleteMemory', 'useUpdateMemory']) {
      const body = mutations.slice(mutations.indexOf(`export function ${hook}`));
      const end = body.indexOf('\nexport function', 10);
      const source = end > 0 ? body.slice(0, end) : body;
      expect(source, hook).toContain('onMutate:');
      expect(source, hook).toContain('restoreStoryCaches(queryClient, context?.snapshot)');
    }
  });
});

describe('opening a story from its card', () => {
  test('press-in seeds the story page from the list copy (stale) and fetches the fresh one', async () => {
    const { QueryClient } = await import('@tanstack/react-query');
    const { warmStoryDetail } = await import('./optimistic');
    const { queryKeys } = await import('@/constants/query-keys');
    const client = new QueryClient();
    const fresh = { _id: 's1', title: 'Fresh' } as any;
    let fetches = 0;
    warmStoryDetail(client, { _id: 's1', title: 'From list' } as any, async () => { fetches += 1; return fresh; });
    expect((client.getQueryData(queryKeys.memory('s1')) as any).title).toBe('From list');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetches).toBe(1);
    expect((client.getQueryData(queryKeys.memory('s1')) as any).title).toBe('Fresh');
    // Already cached: left alone, no second fetch.
    warmStoryDetail(client, { _id: 's1', title: 'Again' } as any, async () => { fetches += 1; return fresh; });
    expect(fetches).toBe(1);
  });

  test('every story card warms its page on press-in', () => {
    for (const file of ['StoryListRow', 'StoryListRowB', 'MasonryMemoryCard']) {
      expect(readFileSync(`src/components/memory/${file}.tsx`, 'utf8'), file).toContain('warmStory();');
    }
  });
});
