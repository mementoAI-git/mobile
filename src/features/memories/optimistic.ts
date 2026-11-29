import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { queryKeys } from '@/constants/query-keys';
import type { IMemory } from '@/types';

/**
 * Optimistic story edits: the change shows the moment it's tapped (bookmark, delete,
 * tags, title), the server catches up behind it, and a refusal puts everything back.
 */

type Pages = { pages?: { docs?: IMemory[] }[] };

/** Applies `patch` to one story in a paginated list; `null` from the patch removes it. */
export function patchStoryInPages<T>(old: T, id: string, patch: (story: IMemory) => IMemory | null): T {
  const data = old as unknown as Pages;
  if (!data?.pages) return old;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      docs: (page.docs ?? []).flatMap((story) => {
        if (story._id !== id) return [story];
        const next = patch(story);
        return next ? [next] : [];
      }),
    })),
  } as unknown as T;
}

const listKeys = (): QueryKey[] => [[queryKeys.stories()[0]], [queryKeys.memories()[0]]];

export type StoryCacheSnapshot = [QueryKey, unknown][];

/** Stops in-flight fetches (so they can't overwrite the edit) and keeps the current data for rollback. */
export async function snapshotStoryCaches(queryClient: QueryClient, id: string): Promise<StoryCacheSnapshot> {
  const keys = [...listKeys(), queryKeys.memory(id)];
  await Promise.all(keys.map((queryKey) => queryClient.cancelQueries({ queryKey })));
  return keys.flatMap((queryKey) => queryClient.getQueriesData({ queryKey }));
}

export function restoreStoryCaches(queryClient: QueryClient, snapshot: StoryCacheSnapshot | undefined): void {
  snapshot?.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
}

/** Patches the story everywhere it's cached: every list page and its own detail entry. */
export function patchStoryEverywhere(
  queryClient: QueryClient,
  id: string,
  patch: (story: IMemory) => IMemory | null,
): void {
  for (const queryKey of listKeys()) {
    queryClient.setQueriesData({ queryKey }, (old: unknown) => patchStoryInPages(old, id, patch));
  }
  queryClient.setQueryData(queryKeys.memory(id), (old: IMemory | undefined) => {
    if (!old) return old;
    return patch(old) ?? old; // A removed story keeps its detail until the delete succeeds.
  });
}

/**
 * Press-in on a story card: the story page opens with what the list already has, and
 * the fresh copy is fetched straight away (it replaces the list copy when it lands).
 * A detail already cached is left alone.
 */
export function warmStoryDetail(
  queryClient: QueryClient,
  memory: IMemory,
  fetchDetail: () => Promise<IMemory | null>,
): void {
  const key = queryKeys.memory(memory._id);
  if (queryClient.getQueryData(key)) return;
  // updatedAt 0 marks the list copy stale, so the page still refetches on open.
  queryClient.setQueryData(key, memory, { updatedAt: 0 });
  void queryClient.prefetchQuery({ queryKey: key, queryFn: fetchDetail, staleTime: 0 }).catch(() => undefined);
}
