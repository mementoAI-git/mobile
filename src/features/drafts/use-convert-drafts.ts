/**
 * Runs the one-time drafts → stories move for the signed-in account
 * (see convert-drafts.ts), and refreshes the story lists when anything moved.
 */
import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { Directory, Paths } from 'expo-file-system';
import client from '@/api/client';
import endpoint from '@/api/endpoint';
import { get, post, put, del } from '@/api/mutations';
import { toast } from '@/components/ui/Toast';
import { invalidateMemoryQueries } from '@/features/memories/cache';
import { serializeMemoryMutationPayload } from '@/features/memories/memory-mutation-payload';
import { logger } from '@/lib/logger';
import { useUserStore } from '@/store';
import type { IFile, IMemory, IPagination } from '@/types';
import { convertDraftsToStories, type ConvertDraftsDeps, type LegacyDraft } from './convert-drafts';

const statusOf = (error: unknown) =>
  (error as { status?: number })?.status ?? (error as { response?: { status?: number } })?.response?.status;

const deps: ConvertDraftsDeps = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
  isOnline: async () => Boolean((await NetInfo.fetch()).isConnected),
  listCloudDrafts: async () => {
    const res = await get<IPagination<IMemory>>(`${endpoint.stories}?status=draft&limit=100`);
    return (res.data?.docs || []).map((memory): LegacyDraft => ({
      id: memory._id,
      // Drafts saved without a title were stored as "Untitled".
      title: memory.title === 'Untitled' ? '' : memory.title || '',
      body: memory.body || '',
      updatedAt: memory.updated_at ? new Date(memory.updated_at).getTime() : 0,
      attachments: (memory.attachments || []).map((att: any) => ({
        fileId: att._id || att.id,
        uri: att.url,
        name: att.name || 'Attachment',
        mimeType: att.type || 'image/jpeg',
      })),
    }));
  },
  createStory: async (payload) => {
    await post<IMemory>(endpoint.memories, serializeMemoryMutationPayload(payload));
  },
  updateStory: async (id, payload) => {
    try {
      await put<IMemory>(endpoint.memory.replace(':id', id), serializeMemoryMutationPayload(payload));
    } catch (error) {
      // The server copy is gone: the device copy becomes the story.
      if (statusOf(error) !== 404) throw error;
      await post<IMemory>(endpoint.memories, serializeMemoryMutationPayload(payload));
    }
  },
  deleteStory: async (id) => {
    try {
      await del(endpoint.memory.replace(':id', id));
    } catch (error) {
      if (statusOf(error) !== 404) throw error;
    }
  },
  uploadFile: async ({ uri, mimeType, name }) => {
    const formData = new FormData();
    formData.append('file', { uri, type: mimeType, name } as any);
    const response = await client.post<{ data: IFile | IFile[] }>(endpoint.upload, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const file = Array.isArray(response.data.data) ? response.data.data[0] : response.data.data;
    if (!file?._id) throw new Error('Upload returned no file');
    return file._id;
  },
  clearDraftMedia: async () => {
    const directory = new Directory(Paths.document, 'draft-media');
    if (directory.exists) directory.delete();
  },
};

/** One run at a time: the first connection event arrives while the first run is going. */
let running = false;

export function useConvertDraftsToStories() {
  const email = useUserStore((s) => s.user?.email);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!email) return;
    let active = true;
    const run = async () => {
      if (running) return;
      running = true;
      let result;
      try {
        result = await convertDraftsToStories(email, deps);
      } finally {
        running = false;
      }
      if (!active) return;
      if ((result.status === 'done' || result.status === 'failed') && result.converted > 0) {
        invalidateMemoryQueries(queryClient, { includeUserStats: true, includeAllStories: true });
        if (result.status === 'done') {
          toast(result.converted === 1 ? 'Your draft is now in your stories.' : `Your ${result.converted} drafts are now in your stories.`, 'success');
        }
      }
      if (result.status === 'failed') logger.handledError('Could not move every draft to stories', new Error('drafts conversion incomplete'));
    };
    // Runs now (the listener reports the current connection at once) and again when it comes back.
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) void run().catch((error) => logger.handledError('Drafts conversion failed', error));
    });
    return () => { active = false; unsubscribe(); };
  }, [email, queryClient]);
}
