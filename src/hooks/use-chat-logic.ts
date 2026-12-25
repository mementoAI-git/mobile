import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { FlashListRef } from '@shopify/flash-list';
import * as Haptics from '@/lib/haptics';
import dayjs from 'dayjs';
import { useQueryClient } from '@tanstack/react-query';
import { useConversationMessages, useMemories, useMemory } from '@/hooks/queries/use-memories';
import { useMemoryByPrompt } from '@/hooks/queries/use-prompts';
import { useStartConversation, useCreateMemory } from '@/hooks/mutations/use-memory-mutations';
import { useStreamChat } from '@/hooks/use-stream-chat';
import { ensureAiConsent } from '@/features/chat/ai-consent-gate';
import { useEnrichmentStats } from '@/hooks/use-enrichment-stats';
import { useProfile } from '@/hooks/queries/use-profile';
import { useUiStore, useAuthStore, useUserStore } from '@/store';
import { useToast } from '@/components/ui/Toast';
import { queryKeys } from '@/constants/query-keys';
import type { ChatMode, LifeDimension } from '@/constants/enrichment';
import type { ChatReplyQuote } from '@/lib/utils';
import type { IMessageAttachment } from '@/types';
import { resolveChatConversationId } from '@/features/chat/navigation';
import type { ChatListMessage } from '@/features/chat/message-list';
import { buildVoiceChatTimeline } from '@/features/chat/voice-chat-timeline';
import { useVoiceCall } from '@/hooks/use-voice-call';
import type { ChatOpener } from '@/features/chat/chat-opener';
import {
  mergeConversationMessagePages,
  mergeAllConversationMessages,
} from '@/features/chat/conversation-pagination';

export function useChatLogic() {
  const { voice: { voiceTimeline } } = useVoiceCall();
  const { id, type, promptTitle } = useLocalSearchParams<{ id?: string; type?: string; promptTitle?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlashListRef<ChatListMessage>>(null);
  const openSheet = useUiStore((s) => s.openSheet);
  const userPrimaryConversationId = useUserStore((s) => s.user?.primary_conversation_id);
  const { data: profile, isLoading: isLoadingProfile } = useProfile();

  // ── Chat mode (open vs deep_dive) ────────────────────────────────────────
  const [chatMode, setChatMode] = useState<ChatMode>('open');
  const [deepDiveDimension, setDeepDiveDimension] = useState<LifeDimension | null>(null);
  const { toast } = useToast();
  const [isStartingConversation, setIsStartingConversation] = useState(false);
  const isCreatingConversationRef = useRef(false);
  const isSendingRef = useRef(false);

  const isPromptType = type === 'prompt';
  const { data: promptMemoryRes, isLoading: isLoadingPromptMemory } = useMemoryByPrompt(
    isPromptType ? (id ?? '') : '',
  );

  const promptMemory =
    promptMemoryRes?.data ??
    (promptMemoryRes?._id || promptMemoryRes?.id ? promptMemoryRes : null);

  const primaryChatId = profile?.primary_conversation_id ?? userPrimaryConversationId ?? null;

  // Lazy fallback: the 50-doc list only fetches when the dedicated
  // prompt lookup missed but a title is available to match on. Common
  // opens (host chat, resolved prompts) skip it entirely.
  const needsLookup = isPromptType && !promptMemory && !!promptTitle;
  const { data: memoriesData } = useMemories({ limit: 50, enabled: needsLookup });
  const allUserMemories = useMemo(() => {
    return memoriesData?.pages?.flatMap((p) => p.docs) ?? [];
  }, [memoriesData]);

  const existingPromptMemory = useMemo(() => {
    if (!isPromptType) return null;
    return allUserMemories.find((c: any) => {
      if (id && id !== 'new' && (c.prompt === id || c.prompt?._id === id || c._id === id)) return true;
      if (promptTitle) {
        const normTitle = promptTitle.trim().toLowerCase();
        const normMemText = (c.prompt_text || c.title || '').trim().toLowerCase();
        if (normMemText === normTitle) return true;
      }
      return false;
    });
  }, [isPromptType, allUserMemories, id, promptTitle]);

  const isObjectId = Boolean(id && /^[0-9a-fA-F]{24}$/.test(id));
  // Prompt reflections have their own dedicated conversation memory separate from the primary host chat.
  // If no conversation memory exists for this prompt yet, activeChatId is null until created on first send.
  const activeChatId = isPromptType
    ? (existingPromptMemory?._id ?? promptMemory?._id ?? promptMemory?.id ?? (isObjectId ? id : null))
    : resolveChatConversationId(id, primaryChatId);

  const { data: memoryDetail } = useMemory(activeChatId ?? '');

  const {
    data: serverMessagePages,
    fetchNextPage: fetchOlderMessages,
    hasNextPage: hasOlderMessages,
    isFetchingNextPage: isFetchingOlderMessages,
    isLoading: isLoadingMessages,
  } = useConversationMessages(activeChatId ?? '');

  const { messages, streaming, streamingText, replyStatus, send: streamSend, abort: stop, clear: clearStreamMessages } = useStreamChat(
    activeChatId ?? undefined,
    isPromptType ? id : undefined,
  );

  // ── Enrichment stats (refetched after each AI response) ─────────────────
  const enrichmentStats = useEnrichmentStats();

  const baseMemoryMessages = useMemo(() => {
    const mem = memoryDetail || existingPromptMemory;
    if (!mem) return [];
    const msgs: ChatListMessage[] = [];
    if (mem.body && mem.body.trim()) {
      msgs.push({
        _id: `mem-body-${mem._id}`,
        role: 'user',
        text: mem.body,
        created_at: mem.created_at || new Date().toISOString(),
        attatchments: mem.attachments,
      });
    }
    return msgs;
  }, [memoryDetail, existingPromptMemory]);

  // FlashList v2 renders chronological data from the bottom without inversion.
  const persistedMessages = useMemo(
    () => {
      const msgs = mergeConversationMessagePages(serverMessagePages?.pages ?? []);
      if (msgs.length === 0 && baseMemoryMessages.length > 0) {
        return baseMemoryMessages;
      }
      return msgs;
    },
    [serverMessagePages?.pages, baseMemoryMessages],
  );
  const serverMessages = serverMessagePages?.pages[0];
  const allMessages = useMemo(() => {
    const merged = mergeAllConversationMessages(persistedMessages, messages);
    return buildVoiceChatTimeline(
      merged.filter((m) => {
        const text = (m.text ?? m.content ?? '').trim();
        const attachments = m.attatchments ?? (m as any).attachments ?? [];
        return text.length > 0 || attachments.length > 0;
      }),
      voiceTimeline?.memoryId === activeChatId ? voiceTimeline : null,
    );
  }, [persistedMessages, messages, voiceTimeline, activeChatId]);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/overview');
    }
  }, [router]);

  const handleActions = useCallback(() => {
    Haptics.selectionAsync();
    router.push({
      pathname: '/chat/settings',
      params: {
        chatId: activeChatId || '',
        enrichmentStats: JSON.stringify(enrichmentStats.stats || {}),
      },
    });
  }, [activeChatId, enrichmentStats.stats, router]);

  const { mutateAsync: startConversationMutation } = useStartConversation();
  const { mutateAsync: createMemoryMutation } = useCreateMemory();

  const send = useCallback(
    async (
      text: string,
      replyTo?: ChatReplyQuote | null,
      attachments?: string[],
      attachmentPreviews?: IMessageAttachment[],
      opener?: ChatOpener,
    ) => {
      if (isSendingRef.current || streaming) return;
      isSendingRef.current = true;

      try {
        // Nothing reaches the AI service until the member has agreed (once per account).
        if (!(await ensureAiConsent())) return;

        let targetChatId = activeChatId;

        // If no host conversation exists yet for host chat, initialize it on the backend
        if (!targetChatId && !isPromptType) {
          if (isCreatingConversationRef.current) return;
          isCreatingConversationRef.current = true;
          setIsStartingConversation(true);
          try {
            const res = await startConversationMutation({});
            const createdMemory = res?.data ?? res;
            const newId = (createdMemory as any)?.memory_id || createdMemory?._id || (createdMemory as any)?.id;
            if (newId) {
              targetChatId = newId;
              queryClient.invalidateQueries({ queryKey: queryKeys.profile });
              const currentUser = useUserStore.getState().user ?? useAuthStore.getState().user;
              if (currentUser) {
                const next = { ...currentUser, primary_conversation_id: newId };
                useUserStore.getState().setUser(next);
                useAuthStore.getState().updateUser(next);
              }
            }
          } catch (err: any) {
            toast(err?.message || 'Failed to initialize conversation. Please try again.', 'error');
            return;
          } finally {
            isCreatingConversationRef.current = false;
            setIsStartingConversation(false);
          }
        }

        // If no conversation exists yet for a prompt reflection, initialize it on the backend
        if (!targetChatId && isPromptType) {
          if (isCreatingConversationRef.current) return;
          isCreatingConversationRef.current = true;
          setIsStartingConversation(true);
          try {
            const isStaticPromptId = Boolean(id && id !== 'new' && /^[0-9a-fA-F]{24}$/.test(id));
            const res = await createMemoryMutation({
              title: promptTitle || 'Daily reflection',
              body: '',
              type: 'conversation',
              status: 'save',
              ...(isStaticPromptId
                ? {
                    prompt_type: 'static',
                    prompt_id: id,
                    reflection_day_key: dayjs().format('YYYY-MM-DD'),
                  }
                : {
                    prompt_type: 'ai-generated',
                    prompt_text: promptTitle || '',
                    reflection_day_key: dayjs().format('YYYY-MM-DD'),
                  }),
            } as any);
            const created = (res as any)?.data ?? res;
            const newId = created?._id || created?.id;
            if (newId) {
              targetChatId = newId;
              queryClient.invalidateQueries({ queryKey: [queryKeys.conversations()[0]] });
              queryClient.invalidateQueries({ queryKey: [queryKeys.dailyPrompts('')[0]] });
            }
          } catch (err: any) {
            toast(err?.message || 'Failed to initialize reflection. Please try again.', 'error');
            return;
          } finally {
            isCreatingConversationRef.current = false;
            setIsStartingConversation(false);
          }
        }

        if (!targetChatId) {
          toast('Conversation could not be started. Please try again.', 'error');
          return;
        }

        await streamSend(text, {
          replyTo,
          chatMode,
          deepDiveDimension,
          attachments,
          attachmentPreviews,
          memoryId: targetChatId,
          opener,
        });
      } finally {
        isSendingRef.current = false;
      }
    },
    [
      activeChatId,
      isPromptType,
      id,
      promptTitle,
      startConversationMutation,
      createMemoryMutation,
      queryClient,
      streamSend,
      chatMode,
      deepDiveDimension,
      streaming,
      toast,
    ],
  );

  // Refetch enrichment stats and prompt memory cache after each AI response.
  // Throttled to one invalidation per 30s — a long session otherwise
  // refetches userStats (+ 3 prompt keys) on every single turn.
  const prevMessagesLengthRef = useRef(messages.length);
  const lastStatsInvalidateRef = useRef(0);
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (
      messages.length > prevMessagesLengthRef.current &&
      lastMessage?.role === 'ai' &&
      Date.now() - lastStatsInvalidateRef.current > 30_000
    ) {
      lastStatsInvalidateRef.current = Date.now();
      queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
      if (isPromptType && id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.overviewPrompts });
        queryClient.invalidateQueries({ queryKey: queryKeys.dailyPrompts() });
        queryClient.invalidateQueries({ queryKey: queryKeys.categoryDetailsPrompts() });
      }
    }
    prevMessagesLengthRef.current = messages.length;
  }, [id, isPromptType, messages, queryClient]);

  // After a reply finishes, reload the saved messages a little later: that is
  // when the server ids (needed to react) and your Memento's reaction arrive.
  const wasStreamingRef = useRef(streaming);
  useEffect(() => {
    const finished = wasStreamingRef.current && !streaming;
    wasStreamingRef.current = streaming;
    if (!finished || !activeChatId) return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.promptMessages(activeChatId) });
    const timers = [setTimeout(refresh, 2_500), setTimeout(refresh, 9_000)];
    return () => timers.forEach(clearTimeout);
  }, [streaming, activeChatId, queryClient]);

  const handleEnterDeepDive = useCallback((dimension: LifeDimension) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setChatMode('deep_dive');
    setDeepDiveDimension(dimension);
  }, []);

  const handleExitDeepDive = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setChatMode('open');
    setDeepDiveDimension(null);
  }, []);

  const isHostChatTab = !id && !isPromptType;
  const isLoading =
    (!serverMessagePages && isLoadingMessages) ||
    (isPromptType && !promptMemoryRes && isLoadingPromptMemory) ||
    (isHostChatTab && !profile && isLoadingProfile);

  return useMemo(
    () => ({
      id,
      activeChatId,
      isPromptType,
      promptMemory,
      /** Prompt question text passed via URL param — available immediately before API resolves */
      promptTitle: promptTitle ?? promptMemory?.title ?? null,
      isStartingConversation,
      router,
      flatListRef,
      serverMessages,
      isLoading,
      allMessages,
      fetchOlderMessages,
      hasOlderMessages,
      isFetchingOlderMessages,
      streaming,
      streamingText,
      replyStatus,
      send,
      stop,
      handleBack,
      handleActions,
      // Chat mode
      chatMode,
      deepDiveDimension,
      handleEnterDeepDive,
      handleExitDeepDive,
      // Enrichment
      enrichmentStats,
    }),
    [
      id,
      activeChatId,
      isPromptType,
      promptMemory,
      promptTitle,
      isStartingConversation,
      router,
      serverMessages,
      isLoading,
      allMessages,
      fetchOlderMessages,
      hasOlderMessages,
      isFetchingOlderMessages,
      streaming,
      streamingText,
      replyStatus,
      send,
      stop,
      handleBack,
      handleActions,
      chatMode,
      deepDiveDimension,
      handleEnterDeepDive,
      handleExitDeepDive,
      enrichmentStats,
    ],
  );
}
