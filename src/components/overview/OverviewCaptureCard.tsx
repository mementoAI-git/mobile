import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  DeviceEventEmitter,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as Haptics from '@/lib/haptics';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import Maximize2 from 'lucide-react-native/icons/maximize-2';
import PhoneCall from 'lucide-react-native/icons/phone-call';
import Mic from 'lucide-react-native/icons/mic';
import Trash2 from 'lucide-react-native/icons/trash';
import { useRecordingSession } from '@/features/overview/recording-session';
import { AudioAttachmentCard } from '@/components/media/AudioAttachmentCard';

import { GlassIconButton } from '@/components/ui/GlassIconButton';
import { Pressable } from '@/components/ui/Touchable';
import { ToolbarTextButton } from '@/components/ui/ToolbarTextButton';
import { toast } from '@/components/ui/Toast';
import { type ThemeColors } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { iconSize, radius, responsiveSpace } from '@/constants/responsive';
import { useThemeColors, useThemeStyles } from '@/hooks/use-theme-colors';
import { useQuickCapture } from '@/hooks/mutations/use-quick-capture';
import {
  CAPTURE_HANDED_OFF_EVENT,
  buildStoryHandoff,
  captureTextKey,
  captureVoiceKey,
  parseSavedVoiceNotes,
  type CaptureHandedOffEvent,
  type CaptureVoiceNote,
} from '@/features/overview/capture-draft';
import { useVoiceCall } from '@/hooks/use-voice-call';
import { TOOLBAR_BUTTON_HEIGHT } from '@/components/ui/ToolbarTextButton.types';
import { GLASS_ICON_BUTTON_SIZE } from '@/components/ui/GlassIconButton.types';

/** Web caps the writing area at nine lines; past that it scrolls into Add story territory. */
const MAX_INPUT_HEIGHT = 9 * 24;
/** A quick thought, not a story: longer writing belongs on the Add story page. */
const CAPTURE_MAX_LENGTH = 2000;

type OverviewCaptureCardProps = {
  userId?: string;
  onAddStory: () => void;
  /** Empty-card text. The stacked greeting asks the question, so the card invites a note;
   *  with the editorial greeting pass "What’s on your mind today?" (as on web). */
  placeholder?: string;
};

/**
 * The Overview "What's on your mind today?" card — mobile port of web
 * `overview-capture-card.tsx`, laid out as an iOS composer: type a quick thought right
 * in the card (Save keeps it as a private quick note), record, talk, or expand into the
 * Add story page, which carries the text and any voice notes with it.
 */
export function OverviewCaptureCard({ userId, onAddStory, placeholder = 'Add something to your Memento' }: OverviewCaptureCardProps) {
  const COLORS = useThemeColors();
  const styles = useThemeStyles(createStyles);
  const router = useRouter();
  const isMountedRef = useRef(true);
  useEffect(() => () => { isMountedRef.current = false; }, []);

  const [text, setText] = useState('');
  const inputRef = useRef<TextInput>(null);
  const textRef = useRef('');
  const [voiceNotes, setVoiceNotes] = useState<CaptureVoiceNote[]>([]);
  const [restored, setRestored] = useState(false);
  const savingRef = useRef(false);
  const handoffIdRef = useRef<string | null>(null);

  const { mutateAsync: quickCapture, isPending: saving } = useQuickCapture();

  // ── Restore and persist the draft per user ────────────────────────────────
  useEffect(() => {
    setRestored(false);
    if (!userId) {
      setRestored(true);
      return;
    }
    let cancelled = false;
    AsyncStorage.multiGet([captureTextKey(userId), captureVoiceKey(userId)])
      .then(([[, savedText], [, savedVoice]]) => {
        if (cancelled) return;
        textRef.current = savedText ?? '';
        setText(savedText ?? '');
        setVoiceNotes(parseSavedVoiceNotes(savedVoice));
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setRestored(true); });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !restored) return;
    const key = captureTextKey(userId);
    (text ? AsyncStorage.setItem(key, text) : AsyncStorage.removeItem(key)).catch(() => undefined);
  }, [text, userId, restored]);

  useEffect(() => {
    if (!userId || !restored) return;
    const key = captureVoiceKey(userId);
    (voiceNotes.length
      ? AsyncStorage.setItem(key, JSON.stringify(voiceNotes))
      : AsyncStorage.removeItem(key)
    ).catch(() => undefined);
  }, [voiceNotes, userId, restored]);

  const updateText = useCallback((next: string) => {
    textRef.current = next;
    setText(next);
  }, []);

  // Let go of the draft once the editor has saved it as a story.
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(CAPTURE_HANDED_OFF_EVENT, (event: CaptureHandedOffEvent) => {
      if (!event || event.handoffId !== handoffIdRef.current) return;
      handoffIdRef.current = null;
      updateText('');
      setVoiceNotes([]);
    });
    return () => sub.remove();
  }, [updateText]);

  // ── Derived state ─────────────────────────────────────────────────────────
  const hasText = text.trim().length > 0;
  const hasDraft = hasText || voiceNotes.length > 0;
  const busy = saving;

  const handleRemoveVoiceNote = useCallback((fileId: string) => {
    Haptics.selectionAsync();
    setVoiceNotes((current) => current.filter((note) => note.fileId !== fileId));
  }, []);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleSaveNow = useCallback(async () => {
    const submitted = textRef.current;
    const attachmentIds = voiceNotes.map((note) => note.fileId);
    if (savingRef.current || (!submitted.trim() && !attachmentIds.length)) return;
    savingRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      await quickCapture({
        body: submitted.trim(),
        attachments: attachmentIds.length ? attachmentIds : undefined,
        visibility: 'private',
      });
      if (!isMountedRef.current) return;
      if (textRef.current === submitted) updateText('');
      setVoiceNotes((current) => current.filter((note) => !attachmentIds.includes(note.fileId)));
        toast('Quick note saved. Details will finish processing in the background.', 'success');
    } catch {
      if (isMountedRef.current) toast('Couldn’t save your thoughts. Try again.', 'error');
    } finally {
      savingRef.current = false;
    }
  }, [quickCapture, updateText, voiceNotes]);

  /** Opens the add-story page with this card's draft. */
  const openStoryWithDraft = useCallback(() => {
    const hasCardDraft = Boolean(textRef.current.trim() || voiceNotes.length);
    let initialDraft: string | undefined;
    if (hasCardDraft) {
      const handoffId = `overview_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      handoffIdRef.current = handoffId;
      initialDraft = encodeURIComponent(JSON.stringify(buildStoryHandoff(handoffId, textRef.current, voiceNotes)));
    }
    router.push({
      pathname: '/editor',
      params: {
        mode: 'story',
        ...(initialDraft ? { initialDraft } : {}),
      },
    });
  }, [router, voiceNotes]);

  const handleUseAsStory = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    openStoryWithDraft();
  }, [openStoryWithDraft]);

  // The mic opens the recorder sheet; Done saves the recording as its own story,
  // which the AI names from the transcript. The card's draft stays as it is.
  const { open: openRecorder } = useRecordingSession();
  const handleRecord = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    openRecorder();
  }, [openRecorder]);

  // One call at a time: during a call (or a recording) Talk says so instead.
  const { openCall } = useVoiceCall();
  const handleTalk = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    openCall();
  }, [openCall]);

  const handleClear = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const hasVoice = voiceNotes.length > 0;
    Alert.alert(
      hasVoice ? 'Clear this draft?' : 'Clear your text?',
      hasVoice
        ? 'This removes your recording and the draft from this card and this device.'
        : 'This removes the draft from this card and this device.',
      [
        { text: 'Keep text', style: 'cancel' },
        {
          text: 'Clear text',
          style: 'destructive',
          onPress: () => {
            updateText('');
            setVoiceNotes([]);
            handoffIdRef.current = null;
          },
        },
      ],
    );
  }, [updateText, voiceNotes.length]);

  // Tapping the card opens the add-story page, carrying any draft with it.
  const handleOpenComposer = useCallback(() => {
    if (textRef.current.trim() || voiceNotes.length) handleUseAsStory();
    else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onAddStory();
    }
  }, [handleUseAsStory, onAddStory, voiceNotes.length]);

  const recordButton = (
    <GlassIconButton
      symbol="mic"
      fallbackIcon={<Mic size={iconSize(20)} color={COLORS.textStrong} strokeWidth={1.75} />}
      onPress={handleRecord}
      disabled={busy}
      accessibilityLabel={hasDraft ? 'Record more' : 'Record your thoughts'}
    />
  );

  // Opens the Add story page, carrying the text and any voice notes.
  const expandButton = (
    <GlassIconButton
      symbol="arrow.up.left.and.arrow.down.right"
      fallbackIcon={<Maximize2 size={iconSize(18)} color={COLORS.textStrong} strokeWidth={1.75} />}
      onPress={handleOpenComposer}
      disabled={busy}
      accessibilityLabel={hasDraft ? 'Continue as a full story' : 'Write a full story'}
    />
  );

  return (
    <Animated.View layout={LinearTransition.duration(220)} style={styles.card} testID="overview-capture-card">
      {/* A real text field: type right here. The serif question is drawn over the empty
          field (a TextInput can't give its placeholder its own font); typed text uses the
          body font, as body copy never uses the serif. */}
      <Pressable style={styles.writingArea} onPress={() => inputRef.current?.focus()} accessible={false}>
        {!hasText && (
          // pointerEvents only works on a View: taps pass through to the field.
          <View pointerEvents="none" style={styles.placeholderOverlay}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[TYPE.captureInput, styles.placeholder]}
            >
              {placeholder}
            </Text>
          </View>
        )}
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={updateText}
          multiline
          editable={!saving}
          scrollEnabled={false}
          maxLength={CAPTURE_MAX_LENGTH}
          selectionColor={COLORS.brand}
          cursorColor={COLORS.brand}
          accessibilityLabel={placeholder}
          accessibilityHint="Type a quick thought. Expand to write it as a full story."
          style={[TYPE.bodyLarge, styles.input, !hasText && styles.inputEmpty]}
        />
      </Pressable>

      {voiceNotes.length > 0 && (
        <View style={styles.voiceNotes}>
          {voiceNotes.map((note) => (
            <Animated.View key={note.fileId} entering={FadeIn.duration(200)}>
              <AudioAttachmentCard
                compact
                item={{ _id: note.fileId, name: 'voice_note.m4a', type: 'audio/m4a', duration: note.duration }}
                onRemove={() => handleRemoveVoiceNote(note.fileId)}
              />
            </Animated.View>
          ))}
        </View>
      )}

      {/* Empty: Talk is the hero (the call-green capsule, first in the row) with record and
          expand as small glass buttons on the right. With a draft, Save becomes the one main
          action, so Talk steps aside and the tools move left. */}
      <View style={styles.actions}>
        {hasDraft ? (
          <>
            <View style={styles.tools}>
              {recordButton}
              {expandButton}
              {voiceNotes.length > 0 && (
                <GlassIconButton
                  symbol="trash"
                  color={COLORS.error}
                  fallbackIcon={<Trash2 size={iconSize(19)} color={COLORS.error} strokeWidth={1.75} />}
                  onPress={handleClear}
                  disabled={busy}
                  accessibilityLabel="Clear this draft"
                />
              )}
            </View>
            <Animated.View entering={FadeIn.duration(200)}>
              <ToolbarTextButton
                label="Save"
                variant="prominent"
                loading={saving}
                accessibilityLabel="Save as a quick note"
                onPress={() => { void handleSaveNow(); }}
              />
            </Animated.View>
          </>
        ) : (
          <>
            <ToolbarTextButton
              label="Talk"
              variant="prominent"
              tint={COLORS.talk}
              symbol="phone.fill"
              fallbackIcon={<PhoneCall size={iconSize(17)} color={COLORS.textInverse} strokeWidth={2} />}
              disabled={busy}
              accessibilityLabel="Talk to Memento"
              onPress={handleTalk}
            />
            <View style={styles.tools}>
              {recordButton}
              {expandButton}
            </View>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const createStyles = (COLORS: ThemeColors) => StyleSheet.create({
  card: {
    borderRadius: radius(24),
    borderWidth: 1,
    borderColor: COLORS.strokeWeaker,
    backgroundColor: COLORS.fillWeak,
    padding: responsiveSpace(20),
    gap: responsiveSpace(16),
  },
  writingArea: {
    // Room for about two lines when empty, so the card reads as a place to write.
    minHeight: 76,
  },
  placeholder: {
    color: COLORS.textWeak,
  },
  placeholderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  input: {
    color: COLORS.textStrong,
    padding: 0,
    minHeight: 76,
    maxHeight: MAX_INPUT_HEIGHT,
    textAlignVertical: 'top',
  },
  inputEmpty: {
    // The caret sits on the serif question's first line.
    paddingTop: 2,
  },
  voiceNotes: {
    gap: responsiveSpace(8),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: responsiveSpace(12),
    // The buttons are SwiftUI views sized after layout (with negative margins for their
    // glass): until they report their size the row could collapse and they'd hang over the
    // card's bottom edge. The row keeps the buttons' height from the first frame.
    minHeight: Math.max(TOOLBAR_BUTTON_HEIGHT, GLASS_ICON_BUTTON_SIZE),
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsiveSpace(10),
  },
});
