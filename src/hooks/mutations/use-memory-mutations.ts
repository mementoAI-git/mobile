import { toast } from '@/components/ui/Toast';
import { patchStoryEverywhere, restoreStoryCaches, snapshotStoryCaches } from '@/features/memories/optimistic';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { post, put, del, patch } from '@/api/mutations';
import endpoint from '@/api/endpoint';
import { invalidateMemoryQueries } from '@/features/memories/cache';
import { queryKeys } from '@/constants/query-keys';
import { chatFileDeleteUrl, dropFileFromPages } from '@/features/chat/delete-chat-file';
import { useAuthStore, useUserStore } from '@/store';
import type { IMemory } from '@/types';
import {
  serializeMemoryMutationPayload,
  type MemoryMutationPayload,
} from '@/features/memories/memory-mutation-payload';
import NetInfo from '@react-native-community/netinfo';
import { useOfflineQueueStore } from '@/store/offline-queue.store';

export function useCreateMemory() {
  const queryClient = useQueryClient();
  const enqueueMutation = useOfflineQueueStore((s) => s.enqueueMutation);

  return useMutation({
    mutationFn: async (payload: MemoryMutationPayload) => {
      const serializedPayload = serializeMemoryMutationPayload(payload);
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        const offlineId = `offline-${Date.now()}`;
        await enqueueMutation('create_memory', { ...serializedPayload, _offlineId: offlineId });
        return {
          data: {
            _id: offlineId,
            title: payload.title,
            capture_source: payload.capture_source,
            body: payload.body,
            tags: payload.tags || [],
            status: payload.status || 'save',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as any,
        };
      }
      return post<IMemory>(endpoint.memories, serializedPayload);
    },
    onSuccess: (res, variables) => {
      const createdMemory = (res as any)?.data;
      if (createdMemory) {
        const injector = (old: any) => {
          if (!old?.pages || old.pages.length === 0) return old;
          const firstPage = old.pages[0];
          return {
            ...old,
            pages: [
              {
                ...firstPage,
                docs: [createdMemory, ...(firstPage.docs ?? [])],
              },
              ...old.pages.slice(1),
            ],
          };
        };
        queryClient.setQueriesData({ queryKey: [queryKeys.stories()[0]] }, injector);
        queryClient.setQueriesData({ queryKey: [queryKeys.memories()[0]] }, injector);
      }
      invalidateMemoryQueries(queryClient, {
        promptId: variables.daily_prompt?.prompt_id,
        promptText: variables.daily_prompt?.pinned_text,
        reflectionDayKey: variables.daily_prompt?.reflection_day_key,
      });
    },
  });
}

/** `id` may be a getter, for a story whose id is only known once an earlier save returns. */
export function useUpdateMemory(memoryId: string | (() => string)) {
  const queryClient = useQueryClient();
  const enqueueMutation = useOfflineQueueStore((s) => s.enqueueMutation);

  const resolveId = () => (typeof memoryId === 'function' ? memoryId() : memoryId);

  return useMutation({
    mutationFn: async (payload: Partial<MemoryMutationPayload>) => {
      const id = resolveId();
      const serializedPayload = serializeMemoryMutationPayload(payload);
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        await enqueueMutation('update_memory', { id, ...serializedPayload });
        return {
          data: {
            _id: id,
            ...serializedPayload,
            updated_at: new Date().toISOString(),
          } as any,
        };
      }
      return put<IMemory>(endpoint.memory.replace(':id', id), serializedPayload);
    },
    // Shown on tap: title, body, tags and status patch every cached copy at once;
    // a refused save puts them back.
    onMutate: async (variables) => {
      const id = resolveId();
      const snapshot = await snapshotStoryCaches(queryClient, id);
      const safeFields: Partial<IMemory> = {};
      if (variables.title  !== undefined) safeFields.title  = variables.title;
      if (variables.body   !== undefined) safeFields.body   = variables.body;
      if (variables.tags   !== undefined) safeFields.tags   = variables.tags;
      if (variables.status !== undefined) safeFields.status = variables.status;
      if (variables.capture_source !== undefined) safeFields.capture_source = variables.capture_source;
      patchStoryEverywhere(queryClient, id, (story) => ({ ...story, ...safeFields }));
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      restoreStoryCaches(queryClient, context?.snapshot);
    },
    onSuccess: (_response, variables) => {
      const id = resolveId();
      // Server PUT returns the PRE-update document (MongoDB { new: false } default),
      // so the optimistic patch stays; the detail refetches quietly below.
      // Silently invalidate the individual memory for the detail screen.
      // The MasonryMemoryGrid key change handles thumbnail updates on the card.
      invalidateMemoryQueries(queryClient, {
        memoryId: id,
        includeStats: false,
        promptId: variables.daily_prompt?.prompt_id,
        promptText: variables.daily_prompt?.pinned_text,
        reflectionDayKey: variables.daily_prompt?.reflection_day_key,
      });
    },
  });
}

export function useDeleteMemory() {
  const queryClient = useQueryClient();
  const enqueueMutation = useOfflineQueueStore((s) => s.enqueueMutation);

  return useMutation({
    mutationFn: async (id: string) => {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        await enqueueMutation('delete_memory', { id });
        return { data: { success: true, id } };
      }
      return del(endpoint.memory.replace(':id', id));
    },
    // Gone from every list on tap; back in place if the server refuses.
    onMutate: async (id) => {
      const snapshot = await snapshotStoryCaches(queryClient, id);
      patchStoryEverywhere(queryClient, id, () => null);
      return { snapshot };
    },
    onError: (_error, _id, context) => {
      restoreStoryCaches(queryClient, context?.snapshot);
    },
    onSuccess: (_res, id) => {
      // Invalidate list feeds and stats caches without refetching the deleted memory
      invalidateMemoryQueries(queryClient);
      // Remove individual memory query from cache so active views don't refetch a deleted entity
      queryClient.removeQueries({ queryKey: queryKeys.memory(id) });
    },
  });
}

/**
 * Deletes a photo or file the member sent in a chat: by message from the chat,
 * by conversation from Shared media. The chat drops it at once.
 */
export function useDeleteChatFile(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fileId, messageId }: { fileId: string; messageId?: string }) =>
      del(chatFileDeleteUrl(fileId, { messageId, conversationId })),
    onSuccess: (_res, { fileId }) => {
      queryClient.setQueryData(queryKeys.promptMessages(conversationId), (data: Parameters<typeof dropFileFromPages>[0]) => dropFileFromPages(data, fileId));
      queryClient.invalidateQueries({ queryKey: queryKeys.promptMessages(conversationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.conversationAttachments(conversationId) });
    },
  });
}

/** Removes a story that is already in Deleted for good (the API refuses it otherwise). */
export function usePermanentlyDeleteMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      del(endpoint.memory.replace(':id', id), { data: { delete_permanently: true } }),
    onMutate: async (id) => {
      const snapshot = await snapshotStoryCaches(queryClient, id);
      patchStoryEverywhere(queryClient, id, () => null);
      return { snapshot };
    },
    onError: (_error, _id, context) => {
      restoreStoryCaches(queryClient, context?.snapshot);
    },
    onSuccess: (_res, id) => {
      invalidateMemoryQueries(queryClient);
      queryClient.removeQueries({ queryKey: queryKeys.memory(id) });
    },
  });
}

export function useRestoreMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      post(endpoint.restoreMemory.replace(':id', id)),
    onSuccess: (_res, id) => {
      invalidateMemoryQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: queryKeys.memory(id) });
    },
  });
}

export function useBookmarkMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, bookmarked }: { id: string; bookmarked: boolean }) =>
      bookmarked
        ? del(endpoint.bookmarkMemory.replace(':id', id))
        : post(endpoint.bookmarkMemory.replace(':id', id)),
    // Flips on tap everywhere the story is shown; flips back if the server refuses.
    // `vars.bookmarked` is the OLD state, the new state is the opposite.
    onMutate: async (vars) => {
      const snapshot = await snapshotStoryCaches(queryClient, vars.id);
      patchStoryEverywhere(queryClient, vars.id, (story) => ({ ...story, bookmarked: !vars.bookmarked }));
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      restoreStoryCaches(queryClient, context?.snapshot);
      toast('We couldn’t update the bookmark. Please try again.', 'error');
    },
  });
}

export function useAddMessage() {
  return useMutation({
    mutationFn: (payload: {
      messages: { text: string; role: string; is_voice?: boolean }[];
      memory_id?: string;
      session_id?: string;
    }) => post<any>(endpoint.addMessageToMemory, payload),
  });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { prompt_id?: string; text?: string }) =>
      post<any>(endpoint.startConversation, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKeys.conversations()[0]] });
    },
  });
}

export function useRenameConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      patch(endpoint.renameConversation.replace(':id', id), { title }),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.memory(id) });
      queryClient.invalidateQueries({ queryKey: [queryKeys.conversations()[0]] });
      queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      del(endpoint.deleteConversation.replace(':id', id)),
    onSuccess: (_data, id) => {
      // The API clears the primary conversation when it is deleted; clear the
      // cached user too, so Chat starts fresh instead of reopening it.
      for (const store of [useUserStore.getState(), useAuthStore.getState()]) {
        const user = store.user;
        if (user?.primary_conversation_id === id) {
          const next = { ...user, primary_conversation_id: null };
          if ('setUser' in store) store.setUser(next);
          else store.updateUser(next);
        }
      }
      queryClient.removeQueries({ queryKey: queryKeys.memory(id) });
      queryClient.invalidateQueries({ queryKey: [queryKeys.conversations()[0]] });
      queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
}
