import { useThemeColors, useThemeStyles, useResolvedAppearance } from '@/hooks/use-theme-colors';
import { ensureAiConsent, hasAiConsentNow } from '@/features/chat/ai-consent-gate';
import { BlurView } from 'expo-blur';
import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { dockFade } from '@/features/layout/page-fade';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useVoiceContent } from '@/features/voice-control/hooks';
import {
  View,
  Text,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { FlashList } from '@shopify/flash-list';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { useSpokenReplies } from '@/hooks/use-spoken-replies';
import X from 'lucide-react-native/icons/x';
import {
  MessageBubble,
  type ChatAttachmentPreviewRequest,
} from '@/components/chat/MessageBubble';
import { VoiceSessionDivider } from '@/components/chat/VoiceSessionDivider';
import { DigitalMindHeader } from '@/components/chat/DigitalMindHeader';
import { VoiceScreenBeam, useHostVoiceBeam } from '@/components/effects/VoiceGlow';
import { FrostedHeaderBackdrop } from '@/components/ui/FrostedHeaderBackdrop';
import { MessageActionsProvider } from '@/components/chat/MessageActionsProvider';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { ThinkingOrb } from '@/components/effects/thinking-orb/ThinkingOrb';
import { ChatInput, type ChatSendPayload } from '@/components/chat/ChatInput';
import { DeepDiveBanner } from '@/components/chat/DeepDiveBanner';
import { PromptReflectionHeader } from '@/components/chat/PromptReflectionHeader';
import { useReflectionCardStyleStore } from '@/store/reflection-card-style.store';
import { StatusBar } from 'expo-status-bar';
import { useQuestionArtworkColour } from '@/hooks/queries/use-question-artwork-colour';
import { questionArtworkSeed, readableInkOn } from '@/features/explore/question-presentation';
import { ChatSkeleton } from '@/components/ui';
import { type ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { dimensionLabel } from '@/constants/enrichment';
import Animated, {
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { useChatLogic } from '@/hooks/use-chat-logic';
import { useFileUpload } from '@/hooks/mutations/use-file-upload';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useBackHandler } from '@/hooks/use-back-handler';
import { queryClient } from '@/lib/query-client';
import { queryKeys } from '@/constants/query-keys';
import * as Haptics from '@/lib/haptics';
import { savedCallVoice } from '@/features/chat/voice-call-voice';
import { useVoiceCall } from '@/hooks/use-voice-call';
import { useAuthStore, useUiStore, useUserStore } from '@/store';
import type { ChatReplyQuote } from '@/lib/utils';
import {
  vs,
  radius,
  minTouchTarget,
  iconSize,
  responsiveSpace,
} from '@/constants/responsive';
import {
  getComposerOverlayBottomPadding,
  getComposerOverlayMaxHeight,
} from '@/features/chat/composer-layout';
import { MediaPreviewModal } from '@/components/ui/MediaPreviewModal';
import { toast } from '@/components/ui/Toast';
import { runtimeDiagnostics } from '@/lib/runtime-diagnostics';
import {
  getChatMessageItemType,
  getChatMessageKey,
} from '@/features/chat/message-list';
import {
  getChatDayLabel,
  shouldShowChatDaySeparator,
  continuesChatRun,
} from '@/features/chat/chat-timeline';

// The 52pt composer pill plus its top padding.
const COLLAPSED_COMPOSER_HEIGHT = minTouchTarget(62);
const COMPOSER_OVERLAY_GAP = responsiveSpace(8);
const COMPOSER_OVERLAY_MIN_HEIGHT = vs(180);
const DEFAULT_HEADER_HEIGHT = 70;
/** How far the header's frosted backdrop fades out below the header row. */
/** How far below the header the frosted blur fades out over the messages. */
const HEADER_FADE_HEIGHT = 48;
/** How far the composer's frosted backdrop fades in above the composer. */
const COMPOSER_FADE_RISE = 44;
const CHAT_VISIBLE_CONTENT_POSITION = Object.freeze({
  autoscrollToBottomThreshold: 0.2,
  startRenderingFromBottom: true,
});
const PROMPT_VISIBLE_CONTENT_POSITION = Object.freeze({
  autoscrollToBottomThreshold: 0.2,
  startRenderingFromBottom: false,
});

/** Memento's presence on the empty chat: the same orb as the typing indicator, breathing slowly. */
function ChatEmptyOrb() {
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const appearance = useResolvedAppearance();
  return (
    <ThinkingOrb
      state="listening"
      size={64}
      paused={!focused}
      theme={appearance === 'light' ? 'light' : 'dark'}
      accessibilityLabel="Memento"
    />
  );
}

// What a fresh chat can actually do (the API's chat tools): interview the person and save
// what they tell it as a story, suggest topics from what Memento knows least, and recall
// what it has learned about them. Each one works with no earlier conversation.
const STARTER_PROMPTS = [
  'Help me write down a memory as a story.',
  'What should I write about today?',
  'What have you learned about me so far?',
] as const;

function ChatDateSeparator({ label }: { label: string }) {
  const styles = useThemeStyles(createStyles);
  return (
    <View style={styles.dateSeparator}>
      <View style={styles.dateSeparatorPill}>
        <Text style={styles.dateSeparatorLabel}>{label}</Text>
      </View>
    </View>
  );
}

const MemoMessageRow = React.memo(function MemoMessageRow({
  item,
  showDate,
  continuesRun,
  isHighlighted,
  onReply,
  onScrollToOriginal,
  onPreviewAttachments,
}: {
  item: any;
  showDate: boolean;
  continuesRun: boolean;
  isHighlighted: boolean;
  onReply: (item: any) => void;
  onScrollToOriginal: (text: string) => void;
  onPreviewAttachments: (request: ChatAttachmentPreviewRequest) => void;
}) {
  const handleReply = useCallback(() => {
    onReply(item);
  }, [item, onReply]);

  const handleScroll = useCallback(() => {
    if (item.replyTo?.text) {
      onScrollToOriginal(item.replyTo.text);
    }
  }, [item.replyTo?.text, onScrollToOriginal]);

  const hasText = ((item.text ?? item.content ?? '') as string).trim().length > 0;
  const rawAttachments = item.attatchments ?? item.attachments ?? [];
  const hasContent = hasText || rawAttachments.length > 0;

  if (!hasContent) return null;

  const timestamp = item.created_at || item.createdAt;

  return (
    <View>
      {showDate && timestamp ? <ChatDateSeparator label={getChatDayLabel(timestamp)} /> : null}
      {item.voice_boundary ? <VoiceSessionDivider active={item.voice_boundary === 'started'} /> : <MessageBubble
        message={item}
        highlighted={isHighlighted}
        continuesRun={continuesRun}
        animated={Boolean(item.isLive)}
        onReply={handleReply}
        onScrollToOriginal={item.replyTo?.text ? handleScroll : undefined}
        onPreviewAttachments={onPreviewAttachments}
      />}
    </View>
  );
});

export default function ChatScreen() {
  const COLORS = useThemeColors();
  const insets = useSafeAreaInsets();
  const styles = useThemeStyles(createStyles);
  const dark = useResolvedAppearance() === 'dark';
  React.useEffect(() => {
    runtimeDiagnostics.record('screen', 'mount', { screen: 'chat' });
    return () => runtimeDiagnostics.record('screen', 'unmount', { screen: 'chat' });
  }, []);
  // Route labels show immediately; the header resolves canonical metadata for direct links.
  const { id: promptId, promptLabel, focusMessageId, focusAttachmentId, initialAudioUri, discussText, discussId, compose } = useLocalSearchParams<{
    id?: string;
    /** From the Topics reflection card's Say it / Write it: start dictating or typing. */
    compose?: string;
    promptLabel?: string;
    focusMessageId?: string;
    focusAttachmentId?: string;
    initialAudioUri?: string;
    /** Overview capture card "Discuss": sent once as the host's message. */
    discussText?: string;
    discussId?: string;
  }>();

  const {
    isPromptType,
    promptMemory,
    promptTitle,
    isStartingConversation,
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
    chatMode,
    deepDiveDimension,
    handleExitDeepDive,
    activeChatId,
    router,
  } = useChatLogic();
  // What Memento can read on this screen: the prompt being answered, and
  // the last few messages.
  useVoiceContent('Reflection', () => promptTitle || promptMemory?.title || '', Boolean(isPromptType));
  useVoiceContent('Latest messages', () =>
    [...(allMessages ?? [])]
      .filter((message) => message?.text)
      .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
      .slice(-6)
      .map((message) => `${message.role === 'user' ? 'Host' : 'Memento'}: ${message.text}`)
      .join(' / '),
  );

  // Intercept Android hardware back to prevent app exit when history is empty
  useBackHandler(handleBack);

  const { voice: voiceCall, startCall: startVoiceCall, callBlocked, requestCall } = useVoiceCall();
  const showInlineVoice = Boolean((voiceCall.isConnected || voiceCall.isConnecting || voiceCall.isEnding) && voiceCall.voiceTimeline?.memoryId === activeChatId);
  const fade = dockFade({ dark, background: COLORS.background, blur: showInlineVoice });
  // The chat draws the beam behind its messages and input, so the app-wide one stands aside.
  const [isFocused, setIsFocused] = useState(false);
  useFocusEffect(useCallback(() => { setIsFocused(true); return () => setIsFocused(false); }, []));
  useHostVoiceBeam(showInlineVoice && isFocused);
  const [replyQuote, setReplyQuote] = useState<ChatReplyQuote | null>(null);
  const [replyQuoteHeight, setReplyQuoteHeight] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(DEFAULT_HEADER_HEIGHT);
  const [chatSurfaceHeight, setChatSurfaceHeight] = useState(0);
  const [attachmentPreview, setAttachmentPreview] = useState<ChatAttachmentPreviewRequest | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const completedFocusRef = useRef<string | null>(null);
  const uploadedInitialAudioRef = useRef<string | null>(null);
  const { mutateAsync: uploadFile } = useFileUpload();

  const isActuallyStreaming = streaming || isStartingConversation;

  useFocusEffect(
    useCallback(() => {
      // Chat-scoped only. profile/memories() are 30s-stale queries that
      // refetch on their own when stale — invalidating them here forced up
      // to 4 refetches (incl. the 50-doc memories list) on every focus.
      if (activeChatId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.promptMessages(activeChatId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.memory(activeChatId) });
      }
    }, [activeChatId])
  );

  const prevMessageCountRef = useRef(allMessages.length);
  React.useEffect(() => {
    if (allMessages.length > prevMessageCountRef.current) {
      requestAnimationFrame(() => {
        try {
          flatListRef.current?.scrollToEnd({ animated: true });
        } catch {
          // Ignore if list is not layout-ready
        }
      });
    }
    prevMessageCountRef.current = allMessages.length;
  }, [allMessages.length, flatListRef]);

  React.useEffect(() => {
    if (!replyQuote) setReplyQuoteHeight(0);
  }, [replyQuote]);

  React.useEffect(() => {
    if (!initialAudioUri || uploadedInitialAudioRef.current === initialAudioUri || isLoading) return;
    uploadedInitialAudioRef.current = initialAudioUri;
    let cancelled = false;

    void (async () => {
      try {
        const file = await uploadFile({
          uri: initialAudioUri,
          type: 'audio/m4a',
          name: `voice_${Date.now()}.m4a`,
        });
        if (cancelled || !file?._id) return;
        await send('', null, [file._id], [{
          _id: file._id,
          url: file.url,
          name: file.name,
          type: file.type ?? 'audio/m4a',
          size: file.size,
        }]);
      } catch {
        if (!cancelled) {
          toast('Could not send your voice reflection. Try again.', 'error');
          uploadedInitialAudioRef.current = null;
        }
      }
    })();

    return () => { cancelled = true; };
  }, [initialAudioUri, isLoading, send, uploadFile]);

  const sentDiscussionRef = useRef<string | null>(null);
  React.useEffect(() => {
    const message = discussText?.trim();
    const identity = discussId ?? message;
    if (!message || !identity || sentDiscussionRef.current === identity || isLoading || isActuallyStreaming) return;
    sentDiscussionRef.current = identity;
    router.setParams({ discussText: undefined, discussId: undefined });
    void send(message).catch(() => {
      toast('Could not start that conversation. Try again.', 'error');
      sentDiscussionRef.current = null;
    });
  }, [discussText, discussId, isLoading, isActuallyStreaming, router, send]);

  React.useEffect(() => {
    const focusIdentity = focusMessageId ?? focusAttachmentId;
    if (!focusIdentity || completedFocusRef.current === focusIdentity) return;
    if (isLoading) return;
    const messageContainsAttachment = (message: any) => {
      if (!focusAttachmentId) return false;
      const attachments = message.attachments ?? message.attatchments ?? [];
      return attachments.some((attachment: any) => String(attachment?._id ?? attachment?.id ?? '') === focusAttachmentId);
    };
    const index = allMessages.findIndex((message: any) => message._id === focusMessageId || messageContainsAttachment(message));
    if (index >= 0) {
      const matchedMessageId = allMessages[index]?._id ?? focusMessageId ?? null;
      completedFocusRef.current = focusIdentity;
      setHighlightedMessageId(matchedMessageId);
      const frame = requestAnimationFrame(() => {
        flatListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.35 });
      });
      const timeout = setTimeout(() => setHighlightedMessageId(null), 2200);
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(timeout);
      };
    }
    if (hasOlderMessages && !isFetchingOlderMessages) {
      void fetchOlderMessages();
    } else if (!hasOlderMessages) {
      completedFocusRef.current = focusIdentity;
    }
  }, [allMessages, fetchOlderMessages, focusAttachmentId, focusMessageId, hasOlderMessages, isFetchingOlderMessages, isLoading]);

  const composerOverlayMaxHeight = React.useMemo(() => (
    getComposerOverlayMaxHeight({
      visibleHeight: chatSurfaceHeight || COMPOSER_OVERLAY_MIN_HEIGHT + headerHeight,
      headerHeight,
      minHeight: COMPOSER_OVERLAY_MIN_HEIGHT,
    })
  ), [chatSurfaceHeight, headerHeight]);

  const messageBottomPadding = React.useMemo(() => (
    getComposerOverlayBottomPadding({
      collapsedComposerHeight: COLLAPSED_COMPOSER_HEIGHT,
      replyQuoteHeight: replyQuote ? replyQuoteHeight : 0,
      gap: COMPOSER_OVERLAY_GAP,
    })
  ), [replyQuote, replyQuoteHeight]);

  // Voice narration is switched on in Chat settings → AI Voice.
  const narration = useSpokenReplies(Boolean(voiceCall.isConnected || voiceCall.isConnecting));
  // Read each reply aloud once it finishes streaming.
  const lastStreamTextRef = useRef('');
  const wasStreamingRef = useRef(false);
  React.useEffect(() => {
    if (streaming) {
      wasStreamingRef.current = true;
      if (streamingText) lastStreamTextRef.current = streamingText;
      return;
    }
    if (!wasStreamingRef.current) return;
    wasStreamingRef.current = false;
    const text = lastStreamTextRef.current;
    lastStreamTextRef.current = '';
    if (text.trim()) void narration.speak(text);
  }, [streaming, streamingText, narration.speak]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleVoiceCall = useCallback(() => {
    // A call elsewhere (another chat, a reflection), one still ending, or a recording:
    // say so, and don't prepare a second call.
    if (!requestCall()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Start preparing the call now, while the call screen opens, for the same
    // conversation and voice it will use (see voice-warm-start.ts). Without a
    // saved voice the user picks one first, and the call screen prepares.
    const profile = useUserStore.getState().user ?? useAuthStore.getState().user;
    const voice = savedCallVoice(profile);
    if (voice) {
      const memoryId =
        activeChatId && /^[0-9a-fA-F]{24}$/.test(activeChatId)
          ? activeChatId
          : profile?.primary_conversation_id;
      voiceCall.prefetch({ memoryId, voiceName: voice.providerVoiceName });
      // With a saved voice there is nothing to choose, so start the call here
      // rather than flashing the voice page open and shut. It carries on in the
      // floating call card; a plan without voice still opens the upgrade page.
      startVoiceCall({ memoryId, voiceName: voice.providerVoiceName });
      return;
    }
    router.push({
      pathname: '/voice-call',
      params: { memoryId: activeChatId ?? '', returnToChat: 'true' },
    });
  }, [activeChatId, requestCall, router, voiceCall, startVoiceCall]);

  const allMessagesRef = useRef(allMessages);
  allMessagesRef.current = allMessages;

  const handleScrollToOriginal = useCallback((quotedText: string) => {
    // Find the message whose content matches the quoted text snippet
    const idx = allMessagesRef.current.findIndex((m: any) => {
      const body = m.text || m.content || '';
      return body.includes(quotedText.slice(0, 60));
    });
    if (idx >= 0 && flatListRef.current) {
      try {
        flatListRef.current.scrollToIndex({ index: idx, animated: true, viewPosition: 0.3 });
        Haptics.selectionAsync();
      } catch { /* scrollToIndex can throw if item not yet rendered */ }
    }
  }, [flatListRef]);

  const handlePreviewAttachments = useCallback((request: ChatAttachmentPreviewRequest) => {
    setAttachmentPreview(request);
  }, []);

  const handleCloseAttachmentPreview = useCallback(() => {
    setAttachmentPreview(null);
  }, []);

  const handleLoadOlderMessages = useCallback(() => {
    if (!hasOlderMessages || isFetchingOlderMessages) return;
    void fetchOlderMessages();
  }, [fetchOlderMessages, hasOlderMessages, isFetchingOlderMessages]);

  const handleReplyMessage = useCallback((item: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setReplyQuote({ role: item.role, text: item.text });
  }, []);

  const handleDismissReplyQuote = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setReplyQuote(null);
  }, []);

  const handleSendPayload = useCallback((payload: ChatSendPayload) => {
    if (showInlineVoice) {
      if (payload.attachmentIds.length) {
        toast('Send attachments after your voice conversation ends.', 'error');
        return false;
      }
      try {
        voiceCall.sendText(replyQuote ? `Replying to: “${replyQuote.text}”\n\n${payload.text}` : payload.text);
        setReplyQuote(null);
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Could not send. Please try again.', 'error');
        return false;
      }
      return;
    }
    const deliver = () => {
      send(
        payload.text,
        replyQuote,
        payload.attachmentIds.length ? payload.attachmentIds : undefined,
        payload.attachmentPreviews.length ? payload.attachmentPreviews : undefined,
      );
      setReplyQuote(null);
    };
    if (hasAiConsentNow()) {
      deliver();
      return;
    }
    // First message: ask for AI consent first, keeping the draft in the composer
    // until the member agrees. Not now leaves it unsent.
    return ensureAiConsent().then((agreed) => {
      if (agreed) deliver();
      return agreed;
    });
  }, [send, replyQuote, showInlineVoice, voiceCall]);

  // Day separators precomputed in one forward pass. renderMessage used to
  // walk backward per row (O(n²) trims + lookups on every render).
  const daySeparatorByKey = useMemo(() => {
    const map = new Map<string, boolean>();
    let previousTimestamp: string | undefined;
    for (const message of allMessages) {
      const text = ((message?.text ?? message?.content ?? '') as string).trim();
      const attachments = message?.attatchments ?? (message as any)?.attachments ?? [];
      const key = getChatMessageKey(message as any);
      if (!text && !attachments.length) {
        map.set(key, false);
        continue;
      }
      const currentTimestamp = (message as any)?.created_at || (message as any)?.createdAt;
      map.set(key, shouldShowChatDaySeparator(previousTimestamp, currentTimestamp));
      if (currentTimestamp) previousTimestamp = currentTimestamp;
    }
    return map;
  }, [allMessages]);

  // Messages-style runs: a reply followed by another from the same sender soon after sits
  // closer to it and leaves the time to the last of the run (fewer, tighter gaps).
  const continuesRunByKey = useMemo(() => {
    const visible = allMessages.filter((message) => {
      const text = ((message?.text ?? message?.content ?? '') as string).trim();
      const attachments = message?.attatchments ?? (message as any)?.attachments ?? [];
      return Boolean(text || attachments.length || (message as any)?.voice_boundary);
    });
    const map = new Map<string, boolean>();
    visible.forEach((message, index) => {
      const next = visible[index + 1];
      const nextStartsDay = next ? daySeparatorByKey.get(getChatMessageKey(next as any)) : false;
      map.set(getChatMessageKey(message as any), !nextStartsDay && continuesChatRun(message as any, next as any));
    });
    return map;
  }, [allMessages, daySeparatorByKey]);

  const renderMessage = useCallback(
    ({ item, index }: { item: any; index: number }) => {
      const itemText = ((item.text ?? item.content ?? '') as string).trim();
      const itemAtt = item.attatchments ?? item.attachments ?? [];
      if (!itemText && !itemAtt.length) {
        return null;
      }

      const showDate = daySeparatorByKey.get(getChatMessageKey(item)) ?? false;
      const continuesRun = continuesRunByKey.get(getChatMessageKey(item)) ?? false;

      return (
        <MemoMessageRow
          item={item}
          showDate={showDate}
          continuesRun={continuesRun}
          isHighlighted={item._id === highlightedMessageId}
          onReply={handleReplyMessage}
          onScrollToOriginal={handleScrollToOriginal}
          onPreviewAttachments={handlePreviewAttachments}
        />
      );
    },
    [handleReplyMessage, handleScrollToOriginal, handlePreviewAttachments, highlightedMessageId, daySeparatorByKey, continuesRunByKey],
  );

  const streamingFooterComponent = React.useMemo(() => {
    if (!isActuallyStreaming) return null;

    return streamingText ? (
      <MessageBubble message={{ role: 'assistant', text: streamingText } as any} animated />
    ) : (
      <TypingIndicator status={replyStatus} />
    );
  }, [isActuallyStreaming, streamingText, replyStatus]);

  // Settings › Preferences: option B colours the top of the page in the question's artwork
  // colour (behind the status bar and header) and shows the question large on it.
  const heroPage = useReflectionCardStyleStore((state) => state.heroPage);
  const heroActive = heroPage && Boolean(isPromptType);
  const { data: heroColour } = useQuestionArtworkColour(
    heroActive ? questionArtworkSeed(promptId, promptTitle || promptMemory?.title || '') : '',
  );
  const hero = heroActive
    ? (heroColour ? { fill: heroColour, ink: readableInkOn(heroColour) } : { fill: COLORS.fillWeak, ink: COLORS.textStrong })
    : undefined;
  const promptHeaderComponent = React.useMemo(() => {
    const displayTitle = promptTitle || promptMemory?.title || '';
    const showPrompt = isPromptType && Boolean(displayTitle);
    if (!isFetchingOlderMessages && !showPrompt) return null;

    return (
      <>
        {isFetchingOlderMessages && (
          <View style={styles.loadingOlderMessages}>
            <ActivityIndicator color={COLORS.textWeak} size="small" />
            <Text style={styles.loadingOlderLabel}>Loading earlier messages</Text>
          </View>
        )}
        {showPrompt && displayTitle ? (
          <PromptReflectionHeader
            title={displayTitle}
            questionId={promptId}
            memoryId={promptMemory?._id}
            bookmarked={Boolean(promptMemory?.bookmarked)}
            category={promptLabel || promptMemory?.category}
            hero={hero}
          />
        ) : null}
      </>
    );
  }, [isFetchingOlderMessages, isPromptType, promptTitle, promptMemory?.title, promptMemory?.category, promptMemory?._id, promptMemory?.bookmarked, promptLabel, promptId, hero?.fill, hero?.ink]);

  // The message list runs under the transparent header, so bubbles scroll beneath it.
  // A deep dive banner sits between them instead, and the list starts below it.
  const showDeepDiveBanner = !isPromptType && chatMode === 'deep_dive' && Boolean(deepDiveDimension);
  const listUnderHeader = showDeepDiveBanner ? 0 : headerHeight;
  // No enrichment or milestone card over the chat: progress lives on Insights and Overview.
  const messagesContentStyle = React.useMemo(
    () => [styles.messagesContent, { paddingBottom: messageBottomPadding, paddingTop: 8 + listUnderHeader }],
    [messageBottomPadding, listUnderHeader],
  );

  const handleSelectStarter = useCallback((prompt: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    send(prompt);
  }, [send]);

  // The empty chat fills the space between the header and the composer: a quiet greeting
  // in the middle and the suggestions in one tray just above the composer, where the thumb is.
  const emptyMinHeight = Math.max(0, chatSurfaceHeight - listUnderHeader - messageBottomPadding - 8);
  const listEmptyComponent = React.useMemo(() => {
    if (isPromptType) return null;

    return (
      <View style={[styles.emptyChat, { minHeight: emptyMinHeight }]}>
        <View style={styles.emptyGreeting}>
          {/* Memento's thinking orb, breathing while the chat is empty */}
          <Animated.View entering={FadeInUp.duration(600)}>
            <ChatEmptyOrb />
          </Animated.View>
          <Animated.Text
            entering={FadeInDown.delay(200)}
            style={[TYPE.screenTitle, styles.emptyTitle]}
          >
            What shall we talk about?
          </Animated.Text>
        </View>

        <Animated.View entering={FadeInDown.delay(300)} style={styles.starterTray}>
          {STARTER_PROMPTS.map((prompt, index) => (
            <TouchableOpacity
              key={prompt}
              onPress={() => handleSelectStarter(prompt)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityHint="Sends this to your companion"
              style={styles.starterRow}
            >
              <View style={[styles.starterRowInner, index > 0 && styles.starterRowDivider]}>
                <Text style={[TYPE.body, styles.starterText]} numberOfLines={2}>
                  {prompt}
                </Text>
                <ArrowUpRight size={18} color={COLORS.textWeak} strokeWidth={1.8} />
              </View>
            </TouchableOpacity>
          ))}
        </Animated.View>
      </View>
    );
  }, [handleSelectStarter, isPromptType, emptyMinHeight, styles, COLORS.textWeak]);

  const content = (
    <View
      className="flex-1"
      onLayout={(event) => setChatSurfaceHeight(event.nativeEvent.layout.height)}
    >

      {/* Option B: the question's colour fills the status bar and header; the band under it scrolls. */}
      {hero ? (
        <>
          <StatusBar style={hero.ink === '#ffffff' ? 'light' : 'dark'} />
          <View pointerEvents="none" style={{ position: 'absolute', top: -insets.top, left: 0, right: 0, height: insets.top + headerHeight, backgroundColor: hero.fill, zIndex: 9 }} />
        </>
      ) : null}
      {/* ── Header ───────────────────────────────────────────────────── */}
      <View style={styles.header} onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
        {hero ? null : <FrostedHeaderBackdrop fade={HEADER_FADE_HEIGHT} blur />}
        {/* Messages layout: back on the left, the digital mind centred, settings on the right.
            The call button lives in the composer. */}
        <GlassIconButton
          symbol="chevron.left"
          fallbackIcon={<ArrowLeft size={21} color={COLORS.textStrong} strokeWidth={2.2} />}
          onPress={handleBack}
          accessibilityLabel="Go back"
        />

        <View style={styles.headerCenter}>
          {isPromptType ? <Text numberOfLines={1} style={[styles.headerTitle, hero && { color: hero.ink }]}>Reflection</Text> : <DigitalMindHeader />}
        </View>

        {/* Web host chat header: SlidersHorizontal for Chat settings. */}
        <GlassIconButton
          symbol="slider.horizontal.3"
          fallbackIcon={<SlidersHorizontal size={20} color={COLORS.textStrong} strokeWidth={1.75} />}
          onPress={handleActions}
          accessibilityLabel={isPromptType ? 'Open prompt settings' : 'Open chat settings'}
        />
      </View>

      {/* ── Contextual chat surfaces ───────────────────────────── */}
      {/* The live voice call is the floating card (FloatingVoiceCall), not an inline panel. */}
      {showDeepDiveBanner && (
        <View>
          {/* Deep dive banner (while in deep_dive mode) */}
          {deepDiveDimension && (
            <View className="px-4 pt-2">
              <DeepDiveBanner
                dimensionLabel={dimensionLabel(deepDiveDimension)}
                onExit={handleExitDeepDive}
              />
            </View>
          )}


        </View>
      )}

      {/* ── Messages ─────────────────────────────────────────────── */}
      <View style={[styles.messageList, { marginTop: -listUnderHeader }]}>
        {isLoading && !allMessages.length ? (
          <View style={{ flex: 1, paddingTop: listUnderHeader }}>
            <ChatSkeleton />
          </View>
        ) : (
          <FlashList
            ref={flatListRef}
            data={allMessages}
            keyExtractor={getChatMessageKey}
            getItemType={getChatMessageItemType}
            // Pre-render distance — fewer blank flashes on fast scroll
            // through variable-height threads. (v2 auto-estimates sizes.)
            drawDistance={500}
            renderItem={renderMessage}
            onStartReached={handleLoadOlderMessages}
            onStartReachedThreshold={0.2}
            contentContainerStyle={messagesContentStyle}
            maintainVisibleContentPosition={isPromptType ? PROMPT_VISIBLE_CONTENT_POSITION : CHAT_VISIBLE_CONTENT_POSITION}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={promptHeaderComponent}
            ListFooterComponent={streamingFooterComponent}
            ListEmptyComponent={listEmptyComponent}
          />
        )}
      </View>

      <View
        pointerEvents="box-none"
        style={styles.composerOverlay}
      >
        <MaskedView
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.composerBackdrop, { bottom: -insets.bottom, opacity: fade.opacity }]}
          maskElement={
            <View style={{ flex: 1 }}>
              <LinearGradient
                colors={['transparent', COLORS.textInverse]}
                style={{ height: COMPOSER_FADE_RISE }}
              />
              <View style={{ flex: 1, backgroundColor: COLORS.textInverse }} />
            </View>
          }
        >
          {/* The page colour, so the fade blends into the screen. Sky themes blur the sky under
              it; in voice mode iOS shows only the blur, so the beam glows through behind the input.
              Both layers stay mounted and only change strength, as in FrostedHeaderBackdrop. */}
          {Platform.OS === 'ios' && (
            <BlurView tint={dark ? 'dark' : 'light'} intensity={fade.blurIntensity} style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: COLORS.pageFade, opacity: showInlineVoice && Platform.OS === 'ios' ? 0 : 1 }]} />
        </MaskedView>
        {/* ── Reply Quote Preview Panel ────────────────────────────── */}
        {replyQuote && (
          <Animated.View
            entering={FadeInDown.duration(200)}
            className="mx-5 mb-2.5 p-3 bg-fill-weaker rounded-2xl flex-row items-center justify-between"
            onLayout={(event) => setReplyQuoteHeight(event.nativeEvent.layout.height)}
          >
            <View className="flex-1 pr-3 pl-3" style={{ borderLeftWidth: 3, borderLeftColor: COLORS.brand }}>
              <Text
                className="text-text-weak"
                numberOfLines={2}
                ellipsizeMode="tail"
                style={TYPE.bodySmall}
              >
                {replyQuote.text}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleDismissReplyQuote}
              activeOpacity={0.7}
              hitSlop={10}
              className="size-6 rounded-full bg-fill-weaker items-center justify-center"
            >
              <X size={12} color={COLORS.textWeak} />
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* ── Chat Input ────────────────────────────────────────────── */}
        <View>
          <ChatInput
            maxComposerHeight={composerOverlayMaxHeight}
            onVoiceCall={handleVoiceCall}
            callUnavailable={Boolean(callBlocked)}
            parentOwnsBottomSafeArea
            voiceMode={showInlineVoice}
            initialAudioUri={initialAudioUri}
            autoStart={compose === 'say' || compose === 'write' ? compose : undefined}
            onSend={handleSendPayload}
            onStop={showInlineVoice ? voiceCall.interrupt : stop}
            disabled={showInlineVoice && (!voiceCall.isConnected || voiceCall.isReconnecting || voiceCall.isEnding)}
            loading={showInlineVoice ? false : isActuallyStreaming || isLoading}
          />
        </View>
      </View>

      {attachmentPreview && (
        <MediaPreviewModal
          visible
          attachments={attachmentPreview.attachments}
          initialIndex={attachmentPreview.initialIndex}
          onClose={handleCloseAttachmentPreview}
        />
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={['top', 'bottom']}>
      {/* Voice mode: the sunset beam rises from the bottom edge of the screen, beneath messages and the input. */}
      {showInlineVoice && <VoiceScreenBeam active={voiceCall.isConnected && !voiceCall.isEnding} level={voiceCall.getPlaybackLevel} />}
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <View style={styles.screenSurface}>
            <MessageActionsProvider bottomInset={messageBottomPadding}>{content}</MessageActionsProvider>
          </View>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.screenSurface}>
          <MessageActionsProvider bottomInset={messageBottomPadding}>{content}</MessageActionsProvider>
        </View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  // Transparent: the SafeAreaView paints the page, so the voice beam behind can show through.
  screenSurface: {
    flex: 1,
  },
  // Transparent and above the message list, which scrolls beneath it.
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    zIndex: 10,
    height: 70,
    paddingHorizontal: 16,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  headerTitle: {
    color: COLORS.textStrong,
    ...TYPE.uiTitle,
    lineHeight: 22,
  },
  messageList: {
    flex: 1,
    position: 'relative',
  },
  messagesContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  emptyChat: {
    justifyContent: 'space-between',
    gap: 32,
  },
  emptyGreeting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    color: COLORS.textStrong,
    textAlign: 'center',
  },
  // One grouped tray like Settings: hairline dividers inset to the text.
  starterTray: {
    borderRadius: 20,
    backgroundColor: COLORS.fillWeak,
    overflow: 'hidden',
  },
  starterRow: {
    minHeight: 52,
    paddingLeft: 16,
  },
  starterRowInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingRight: 16,
  },
  starterRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.strokeWeak,
  },
  starterText: {
    flex: 1,
    color: COLORS.textStrong,
  },
  dateSeparator: {
    alignItems: 'center',
    paddingBottom: 12,
    paddingTop: 4,
  },
  dateSeparatorPill: {
    backgroundColor: COLORS.fillWeak,
    borderColor: COLORS.strokeWeaker,
    borderRadius: radius(10),
    borderWidth: 1,
    minHeight: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  dateSeparatorLabel: {
    color: COLORS.textBase,
    ...TYPE.metadata,
    lineHeight: 14,
  },
  loadingOlderMessages: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    justifyContent: 'center',
    minHeight: 40,
  },
  loadingOlderLabel: {
    color: COLORS.textWeak,
    ...TYPE.bodySmall,
    lineHeight: 16,
  },
  composerOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  },
  composerBackdrop: {
    ...StyleSheet.absoluteFill,
    top: -COMPOSER_FADE_RISE,
    overflow: 'hidden',
  },
});
