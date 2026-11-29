import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fetchEntity } from '@/api/domain-fetchers';
import endpoint from '@/api/endpoint';
import { warmStoryDetail } from '@/features/memories/optimistic';
import type { IMemory } from '@/types';

/** Call on a story card's press-in: the story page then opens with content, not a spinner. */
export function useWarmStory(memory: IMemory) {
  const queryClient = useQueryClient();
  return useCallback(() => {
    warmStoryDetail(queryClient, memory, () => fetchEntity<IMemory>(endpoint.memory.replace(':id', memory._id)));
  }, [memory, queryClient]);
}
