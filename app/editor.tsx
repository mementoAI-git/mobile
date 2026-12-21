import { SheetCloseButton, SheetDoneButton } from '@/components/ui/SheetBarButton';
import { ToolbarTextButton } from '@/components/ui/ToolbarTextButton';
import { hasMeaningfulStoryBodyContent, storyBodyRepeatsTitle } from '@/features/editor/story-content';
import { useThemeColors } from '@/hooks/use-theme-colors';
/**
 * app/editor.tsx — the story editor (title + body + media). Done and close save
 * the story; a story without a title is saved as a quick note and named later.
 * Opens as a fullScreenModal.
 */
import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  AppState,
  BackHandler,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
  DeviceEventEmitter,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { Pressable, TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { NativeModalSafeAreaBoundary } from '@/components/system/NativeModalSafeAreaBoundary';
import X from 'lucide-react-native/icons/x';
import FileText from 'lucide-react-native/icons/file-text';
import Play from 'lucide-react-native/icons/play';
import Camera from 'lucide-react-native/icons/camera';
import Mic from 'lucide-react-native/icons/mic';
import Video from 'lucide-react-native/icons/video';
import * as Haptics from '@/lib/haptics';
import * as ImagePicker from 'expo-image-picker';
import { requestLibraryPickerAccess, launchLibraryPicker } from '@/features/media/library-picker-access';
import * as ExpoCamera from 'expo-camera';
import * as DocumentPicker from 'expo-document-picker';
import Animated, { FadeIn, FadeOut, FadeInDown } from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, FONTS } from '@/constants/tokens';
import { TYPE } from '@/constants/typography';
import { CAPTURE_HANDED_OFF_EVENT, parseStoryHandoff, type CaptureHandedOffEvent } from '@/features/overview/capture-draft';
import { minTouchTarget } from '@/constants/responsive';
import { useUserStore } from '@/store';
import NetInfo from '@react-native-community/netinfo';
import { useCreateMemory, useUpdateMemory } from '@/hooks/mutations/use-memory-mutations';
import { useFileUpload } from '@/hooks/mutations/use-file-upload';
import { useMemoriesStats } from '@/hooks/queries/use-memories';
import { celebrateFirstStory, isFirstStory } from '@/features/ceremony/first-story';
import { useStoryRecording } from '@/hooks/use-story-recording';
import { Button } from '@/components/ui/Button';
import { StoryRecordingPanel } from '@/components/editor/StoryRecordingPanel';
import { extractUrls } from '@/hooks/use-link-preview';
import { useToast, ToastViewport } from '@/components/ui/Toast';
import { snapshotEditorBody } from '@/features/editor/exit-editor';
import { hasStoryContent, isSavedStory, storySaveSignature, type StorySaveResult } from '@/features/editor/story-save';
import { EditorActionBar } from '@/components/ui/EditorActionBar';
import { MediaPreviewModal } from '@/components/ui/MediaPreviewModal';
import { CameraCaptureModal } from '@/components/ui/CameraCaptureModal';
import { RecordingStatus } from '@/components/ui/RecordingStatus';
import { useVoiceTextField } from '@/features/voice-control/hooks';
import { plainTextToStoryHtml, storyHtmlToPlainText } from '@/features/voice-control/story-text';
import { StoryRichEditor, FormattingToolbar, type StoryRichEditorRef } from '@/components/ui/StoryRichEditor';
import { StoryComposerBackdrop } from '@/components/editor/StoryComposerBackdrop';
import { LinkPreviews } from '@/components/ui/LinkPreview';
import { AudioAttachmentCard } from '@/components/media/AudioAttachmentCard';
import type { EditorBridge } from '@10play/tentap-editor';
import type { IFile } from '@/types';
import { deriveMemoryAudience, normalizeAudienceIds } from '@/features/memories/memory-audience';
import { buildEditorPublishPayload } from '@/features/editor/editor-publish-payload';
import { singleLineTitle } from '@/features/editor/title-input';
import { isPermissionGranted, type PermissionLike } from '@/lib/permission-recovery';
import { showPermissionRecoveryAlert } from '@/lib/show-permission-recovery-alert';
import {
  DOCUMENT_PICKER_MIME_TYPES,
  MAX_ATTACHMENT_FILE_MB,
  getDocumentUploadInput,
  getMediaUploadInput,
  isFileTooLarge,
} from '@/features/media/attachments';
import {
  getUploadedAttachmentIds,
  hasUploadingAttachments,
  type UploadAttachment,
} from '@/features/media/attachment-upload-state';
import { useAttachmentUploads } from '@/features/media/use-attachment-uploads';
import { File } from 'expo-file-system';

// ─── Constants ────────────────────────────────────────────────────────────────

const FILE_INPUT_MIME = DOCUMENT_PICKER_MIME_TYPES;


// ─── Types ────────────────────────────────────────────────────────────────────

type AttachmentItem = UploadAttachment<IFile>;

/** What the share sheet starts a new story with: `{ body: text, attachments: [{ url, name, type }] }`. */
function parseSharedStart(raw?: string): { body: string; files: { uri: string; name: string; mimeType: string }[] } {
  if (!raw) return { body: '', files: [] };
  try {
    const data = JSON.parse(decodeURIComponent(raw));
    const text = typeof data?.body === 'string' ? data.body.trim() : '';
    const files = Array.isArray(data?.attachments)
      ? data.attachments
        .filter((a: any) => typeof a?.url === 'string' && a.url)
        .map((a: any) => ({ uri: a.url, name: a.name || 'shared_file', mimeType: a.type || 'application/octet-stream' }))
      : [];
    return { body: text ? plainTextToStoryHtml(text) : '', files };
  } catch {
    return { body: '', files: [] };
  }
}

// ─── Main Editor Screen ───────────────────────────────────────────────────────

/** Voice recordings in the editor: the story page's audio card, with upload and remove controls. */
function VoiceRecordingCards({ attachments, title, onRemove }: {
  attachments: AttachmentItem[];
  title: string;
  onRemove: (clientId: string) => void;
}) {
  const label = title.trim() || 'Voice recording';
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
      {attachments.map(a => (
        <AudioAttachmentCard
          key={a.clientId}
          memoryTitle={label}
          item={{ _id: a.fileId ?? a.clientId, name: a.name, type: a.mimeType, duration: a.duration }}
          uploading={a.isUploading}
          onRemove={() => onRemove(a.clientId)}
        />
      ))}
    </View>
  );
}


/** The title lines up with the story's text (the editor's 20px side padding). */
const STORY_TEXT_INSET = 20;
const STORY_TITLE_GAP = 12;
/** Room kept between the caret and the keyboard or the top of the page. */
const STORY_CARET_MARGIN = 32;

export default function EditorScreen() {
  const COLORS = useThemeColors();
  const router = useRouter();
  const { memoryId, initialData, lockMode, initialDraft, autoRecord } = useLocalSearchParams<{
    memoryId?: string;
    /** Editing: the story's JSON. New story from the share sheet: `{ body, attachments }` to start from. */
    initialData?: string;
    lockMode?: string;
    /** Overview capture card "Use as story" handoff (new stories only). */
    initialDraft?: string;
    /** Overview capture card mic: start recording as soon as the page is ready. */
    autoRecord?: string;
  }>();
  const isEditing = !!memoryId;
  const showComposerPaper = !isEditing;

  const user = useUserStore(s => s.user);
  const { data: memoriesStats } = useMemoriesStats();

  const initialParsedData = useMemo(() => {
    if (isEditing && initialData) {
      try {
        return JSON.parse(decodeURIComponent(initialData));
      } catch {}
    }
    return null;
  }, [isEditing, initialData]);

  // An edited story keeps its tags; new stories get theirs in the background.
  const initialTags = useMemo<string[]>(() => {
    if (initialParsedData?.tags && Array.isArray(initialParsedData.tags)) {
      return initialParsedData.tags.filter((tag: unknown): tag is string => typeof tag === 'string');
    }
    return [];
  }, [initialParsedData]);

  const initialBeneficiaryIds = useMemo(() => {
    if (initialParsedData?.beneficiaries && Array.isArray(initialParsedData.beneficiaries)) {
      return normalizeAudienceIds(initialParsedData.beneficiaries);
    }
    return [];
  }, [initialParsedData]);

  const initialGroupIds = useMemo(() => {
    if (initialParsedData?.groups && Array.isArray(initialParsedData.groups)) {
      return normalizeAudienceIds(initialParsedData.groups);
    }
    return [];
  }, [initialParsedData]);

  const titleRef = useRef<TextInput>(null);
  const richEditorRef = useRef<StoryRichEditorRef>(null);

  // ── One page: the title and body scroll together in one ScrollView ──
  const storyScrollRef = useRef<ScrollView>(null);
  const storyScrollY = useRef(0);
  const storyViewportHeight = useRef(0);
  const storyCaret = useRef<{ top: number; bottom: number } | null>(null);
  /** Keep the caret between the top of the page and the keyboard while typing. */
  const keepStoryCaretInView = useCallback(() => {
    const caret = storyCaret.current;
    const viewport = storyViewportHeight.current;
    if (!caret || !viewport) return;
    const top = storyBodyYRef.current + caret.top;
    const bottom = storyBodyYRef.current + caret.bottom;
    const margin = STORY_CARET_MARGIN;
    if (bottom > storyScrollY.current + viewport - margin) {
      storyScrollRef.current?.scrollTo({ y: bottom - viewport + margin * 2, animated: true });
    } else if (top < storyScrollY.current + margin) {
      storyScrollRef.current?.scrollTo({ y: Math.max(0, top - margin), animated: true });
    }
  }, []);
  const storyBodyYRef = useRef(0);
  const handleStoryBodyLayout = useCallback((event: LayoutChangeEvent) => {
    const { y } = event.nativeEvent.layout;
    storyBodyYRef.current = y;
  }, []);
  const handleStoryCaret = useCallback((caret: { top: number; bottom: number }) => {
    storyCaret.current = caret;
    keepStoryCaretInView();
  }, [keepStoryCaretInView]);
  const handleStoryScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    storyScrollY.current = event.nativeEvent.contentOffset.y;
  }, []);
  // The keyboard (KeyboardAvoidingView) shrinks the page: keep the caret above it.
  const handleStoryViewport = useCallback((event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    storyViewportHeight.current = height;
    requestAnimationFrame(keepStoryCaretInView);
  }, [keepStoryCaretInView]);
  const isMountedRef = useRef(true);
  const exitingRef = useRef(false);
  // Set when this story came from the Overview capture card, so the card can let go of it.
  const handoffIdRef = useRef<string | null>(null);
  const emitHandedOff = useCallback((outcome: CaptureHandedOffEvent['outcome']) => {
    const handoffId = handoffIdRef.current;
    if (!handoffId) return;
    handoffIdRef.current = null;
    DeviceEventEmitter.emit(CAPTURE_HANDED_OFF_EVENT, { handoffId, outcome } satisfies CaptureHandedOffEvent);
  }, []);

  // Refs to track latest title/body synchronously — avoids stale closures when saving
  const latestTitleRef = useRef('');
  const latestBodyRef = useRef('');

  // Story state
  const [title, setTitle] = useState('');
  const [storyBody, setStoryBody] = useState('');
  const [storyLinkText, setStoryLinkText] = useState('');
  useEffect(() => { setStoryLinkText(extractUrls(storyBody).join('\n')); }, [storyBody]);
  const [dismissedLinks, setDismissedLinks] = useState<string[]>([]);
  const [storyHasContent, setStoryHasContent] = useState(false);
  const storyHasContentRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDraftLoaded, setIsDraftLoaded] = useState(false);
  const [editorBridge, setEditorBridge] = useState<EditorBridge | null>(null);
  const handleBridgeReady = useCallback((bridge: EditorBridge) => setEditorBridge(bridge), []);


  // Shared
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [cameraVisible, setCameraVisible] = useState(false);

  // The story's id once saved: the edited story's, or the one the first save created.
  const savedMemoryIdRef = useRef<string>(memoryId ?? '');
  // What the last save wrote (an edited story starts as saved), so unchanged stories aren't resent.
  const lastSavedSignatureRef = useRef<string | null>(null);
  const saveChainRef = useRef<Promise<unknown>>(Promise.resolve());
  const { mutateAsync: createMemoryAsync } = useCreateMemory();
  const { mutateAsync: updateMemoryAsync } = useUpdateMemory(() => savedMemoryIdRef.current);
  const { mutateAsync: uploadFileMutation } = useFileUpload();
  const { toast } = useToast();
  const {
    attachments,
    setAttachments,
    uploadAndAdd,
  } = useAttachmentUploads<IFile>({
    uploadFile: uploadFileMutation,
    insert: 'prepend',
    isMountedRef,
    // The chip goes away, so say which file and what to do: storage full is its own case.
    onUploadFailure: ({ name, reason }) => {
      const full = /storage|quota|space|limit/i.test(reason ?? '');
      toast(full
        ? 'Your Memento storage is full, so this file wasn’t added. Free up space or upgrade to add it.'
        : `${name || 'A file'} wasn’t added. Check your connection and add it again.`, 'error');
    },
  });
  // The previewer needs the saved File id to load a voice note's transcript.
  const previewAttachments = useMemo(
    () => attachments.map((a) => ({ ...a, persistedFileId: a.fileId ?? undefined })),
    [attachments],
  );
  const handleMicrophonePermissionDenied = useCallback((permission: PermissionLike) => {
    showPermissionRecoveryAlert({
      permission,
      title: 'Microphone is off',
      description: 'Allow microphone access to record your story.',
      settingsDescription: 'Microphone access is turned off in Settings. Turn it back on to record your story.',
    });
  }, []);
  // A recording joins the story as a voice note; it is not transcribed into the text.
  const attachRecording = useCallback(async (uri: string, seconds: number) => {
    const file = await uploadAndAdd(uri, 'audio/m4a', `voice_${Date.now()}.m4a`, { isVoice: true, duration: seconds });
    if (!file) throw new Error('Could not add the recording. It is saved for retry.');
  }, [uploadAndAdd]);
  const { start: startRecording, stop: stopRecording, cancel: cancelRecording, retry: retryRecording,
    discard: discardRecording, isRecording: isCapturing, isStarting, isTranscribing, canRetry, error: dictationError,
    levels: recordingLevels, duration: recDuration } = useStoryRecording({
    owner: user?.email || 'local',
    onRecording: attachRecording,
    onPermissionDenied: handleMicrophonePermissionDenied,
  });
  const isRecording = isCapturing || isStarting;
  const handleCancelDictation = useCallback(() => {
    Haptics.selectionAsync();
    void cancelRecording();
  }, [cancelRecording]);
  const handleStopDictation = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void stopRecording();
  }, [stopRecording]);

  useEffect(() => { isMountedRef.current = true; return () => { isMountedRef.current = false; }; }, []);

  // Pre-populate from edit params or the Overview capture card handoff
  useEffect(() => {
    if (isEditing && initialData) {
      // Edit mode — decode full memory JSON seeded by handleEdit
      try {
        const d = JSON.parse(decodeURIComponent(initialData));
        // A one-line note named with its own sentence opens as that one line, not twice.
        if (storyBodyRepeatsTitle(d.title, d.body)) d.body = '';
        if (d.title) { setTitle(d.title); latestTitleRef.current = d.title; }
        if (d.body) {
          setStoryBody(d.body);
          latestBodyRef.current = d.body;
          const hasContent = hasMeaningfulStoryBodyContent(d.body);
          storyHasContentRef.current = hasContent;
          setStoryHasContent(hasContent);
        }
        lastSavedSignatureRef.current = storySaveSignature({
          title: d.title ?? '',
          body: d.body ?? '',
          attachmentIds: Array.isArray(d.attachments) ? d.attachments.map((a: any) => a.id).filter(Boolean) : [],
        });
        // Seed existing attachments — already on server, no re-upload needed
        if (Array.isArray(d.attachments) && d.attachments.length) {
          setAttachments(d.attachments.map((a: any) => ({
            clientId: a.id || `existing_${Math.random().toString(36).slice(2)}`,
            fileId: a.id || '',
            uri: a.url || '',
            name: a.name || '',
            mimeType: a.type || 'image/jpeg',
            isUploading: false,
          })));
        }
      } catch { /* ignore malformed JSON */ }
      setIsDraftLoaded(true);
    } else if (!isEditing) {
      // Seed a new story shared from another app: its text, and its file uploaded here.
      const shared = parseSharedStart(initialData);
      if (shared.body) {
        setStoryBody(shared.body);
        latestBodyRef.current = shared.body;
        storyHasContentRef.current = true;
        setStoryHasContent(true);
      }
      for (const file of shared.files) void uploadAndAdd(file.uri, file.mimeType, file.name);
      // Seed a new story handed over from the Overview capture card.
      const handoff = parseStoryHandoff(initialDraft);
      if (handoff) {
        handoffIdRef.current = handoff.handoffId;
        if (handoff.body) {
          setStoryBody(handoff.body);
          latestBodyRef.current = handoff.body;
          const hasContent = hasMeaningfulStoryBodyContent(handoff.body);
          storyHasContentRef.current = hasContent;
          setStoryHasContent(hasContent);
        }
        if (handoff.attachments.length) {
          setAttachments(handoff.attachments.map((a: any) => ({
            clientId: a.id || `handoff_${Math.random().toString(36).slice(2)}`,
            fileId: a.id || '',
            uri: a.url || '',
            name: a.name || '',
            mimeType: a.type || 'audio/m4a',
            isVoice: Boolean(a.isVoice),
            duration: a.duration,
            isUploading: false,
          })));
        }
      }
      setIsDraftLoaded(true);
    }
    const t = setTimeout(() => { titleRef.current?.focus(); }, 200);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImagePicker = useCallback(async () => {
    Haptics.selectionAsync();
    const permission = await requestLibraryPickerAccess();
    if (!isPermissionGranted(permission)) {
      showPermissionRecoveryAlert({
        permission,
        title: 'Media is tucked away',
        description: 'Allow photo and video access to attach media to this memory.',
        settingsDescription: 'Photo and video access is turned off in Settings. Turn it back on to attach media to this memory.',
      });
      return;
    }
    const result = await launchLibraryPicker({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, quality: 0.85 });
    if (!result.canceled) await Promise.all(result.assets.map((a) => {
      const upload = getMediaUploadInput(a);
      // Too big to upload: say so now rather than after a long, failing upload.
      if (isFileTooLarge(upload.fileSize)) {
        toast(`${upload.name || 'This file'} is over the ${MAX_ATTACHMENT_FILE_MB}MB limit.`, 'error');
        return Promise.resolve();
      }
      return uploadAndAdd(upload.uri, upload.mimeType, upload.name);
    }));
  }, [uploadAndAdd, toast]);

  // Camera button — opens the CameraCaptureModal which supports both photo
  // and video recording via expo-camera's CameraView. The modal handles its
  // own permissions and calls onCapture once the user snaps or records.
  const handleOpenCamera = useCallback(() => {
    Haptics.selectionAsync();
    setCameraVisible(true);
  }, []);

  const handleCameraCapture = useCallback(async (uri: string, mimeType: string, fileName: string) => {
    setCameraVisible(false);
    // A long camera video can pass the upload limit: say so before uploading.
    let size: number | undefined;
    try { size = new File(uri).size ?? undefined; } catch { size = undefined; }
    if (isFileTooLarge(size)) {
      toast(`That recording is over the ${MAX_ATTACHMENT_FILE_MB}MB limit. Try a shorter one.`, 'error');
      return;
    }
    await uploadAndAdd(uri, mimeType, fileName);
  }, [uploadAndAdd, toast]);

  const handleAudioFile = useCallback(async () => {
    Haptics.selectionAsync();
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: FILE_INPUT_MIME, copyToCacheDirectory: true });
      if (!result.canceled && result.assets[0]) {
        const upload = getDocumentUploadInput(result.assets[0]);
        if (isFileTooLarge(upload.fileSize)) { toast(`File exceeds ${MAX_ATTACHMENT_FILE_MB}MB limit`, 'error'); return; }
        await uploadAndAdd(upload.uri, upload.mimeType, upload.name);
      }
    } catch {}
  }, [uploadAndAdd, toast]);

  const handleVoice = useCallback(async () => {
    Haptics.selectionAsync();
    if (isRecording) { await stopRecording(); return; }
    if (isTranscribing) return;
    if (canRetry) { await retryRecording(); return; }
    richEditorRef.current?.beginDictation();
    editorBridge?.blur();
    Keyboard.dismiss();
    await startRecording();
  }, [isRecording, stopRecording, isTranscribing, canRetry, retryRecording, editorBridge, startRecording]);

  // The Overview mic opens this page and records here, exactly as the toolbar mic does.
  const autoRecordStartedRef = useRef(false);
  useEffect(() => {
    if (autoRecord !== 'true' || autoRecordStartedRef.current) return;
    if (isEditing || !isDraftLoaded || !editorBridge) return;
    autoRecordStartedRef.current = true;
    void handleVoice();
  }, [autoRecord, isEditing, isDraftLoaded, editorBridge, handleVoice]);

  const attachmentGroups = useMemo(() => {
    const mediaAttachments: AttachmentItem[] = [];
    const voiceAttachments: AttachmentItem[] = [];
    const documentAttachments: AttachmentItem[] = [];

    for (const attachment of attachments) {
      if (attachment.mimeType.startsWith('image/') || attachment.mimeType.startsWith('video/')) {
        mediaAttachments.push(attachment);
      } else if (attachment.isVoice) {
        voiceAttachments.push(attachment);
      } else {
        documentAttachments.push(attachment);
      }
    }

    return {
      anyUploading: hasUploadingAttachments(attachments),
      uploadedIds: getUploadedAttachmentIds(attachments),
      mediaAttachments,
      voiceAttachments,
      documentAttachments,
    };
  }, [attachments]);
  const { anyUploading, uploadedIds, mediaAttachments, voiceAttachments, documentAttachments } = attachmentGroups;

  const handleRemoveAttachment = useCallback((clientId: string) => {
    Haptics.selectionAsync();
    setAttachments(prev => prev.filter(x => x.clientId !== clientId));
  }, []);

  const handleOpenAttachmentPreview = useCallback((idx: number) => {
    Haptics.selectionAsync();
    setPreviewIndex(idx);
    setPreviewVisible(true);
  }, []);

  // Stable onChange for StoryRichEditor — avoids recreating the bridge on every render
  // Keep autosave and URL previews current without rerendering for every body edit.
  const handleStoryBodyChange = useCallback((v: string) => {
    latestBodyRef.current = v;
    const links = extractUrls(v).join('\n');
    setStoryLinkText(previous => previous === links ? previous : links);

    // Only update content state when transitioning (has content vs no content)
    const hasContent = hasMeaningfulStoryBodyContent(v);
    if (hasContent !== storyHasContentRef.current) {
      storyHasContentRef.current = hasContent;
      setStoryHasContent(hasContent);
    }
  }, []);
  const storyCanContinue = Boolean(title.trim()) || storyHasContent || uploadedIds.length > 0;
  // Voice can read and type the title, the story and a quick note, so the
  // host sees the words appear here instead of on another screen.
  const handleTitleChange = useCallback((raw: string) => {
    const v = singleLineTitle(raw);
    setTitle(v);
    latestTitleRef.current = v;
  }, []);
  const writeStoryByVoice = useCallback((text: string) => {
    const html = plainTextToStoryHtml(text);
    richEditorRef.current?.setContent(html);
    handleStoryBodyChange(html);
  }, [handleStoryBodyChange]);
  const readStoryForVoice = useCallback(() => storyHtmlToPlainText(latestBodyRef.current), []);
  useVoiceTextField('title', title, handleTitleChange);
  useVoiceTextField('story', readStoryForVoice, writeStoryByVoice);
  // ── Saving: Done, the close X and leaving the app save the story. No drafts. ──
  const uploadedIdsRef = useRef(uploadedIds);
  uploadedIdsRef.current = uploadedIds;
  const anyUploadingRef = useRef(anyUploading);
  anyUploadingRef.current = anyUploading;
  // New stories are private; an edited story keeps its audience.
  const storyAudience = useMemo(() => deriveMemoryAudience({
    visibility: initialParsedData?.visibility,
    beneficiaries: initialBeneficiaryIds,
    groups: initialGroupIds,
  }), [initialParsedData, initialBeneficiaryIds, initialGroupIds]);

  /** Saves the story as it is now: created the first time, updated after. Saves run one at a time. */
  const saveStory = useCallback(({ force = false }: { force?: boolean } = {}): Promise<StorySaveResult> => {
    const run = async (): Promise<StorySaveResult> => {
      const body = await snapshotEditorBody(richEditorRef.current ? () => richEditorRef.current!.getHTML() : undefined, () => latestBodyRef.current);
      latestBodyRef.current = body;
      const snapshot = { title: latestTitleRef.current, body, attachmentIds: uploadedIdsRef.current };
      if (!hasStoryContent(snapshot)) return { status: 'empty' };
      const signature = storySaveSignature(snapshot);
      if (savedMemoryIdRef.current && signature === lastSavedSignatureRef.current && !force) {
        return { status: 'unchanged', id: savedMemoryIdRef.current };
      }
      const payload = buildEditorPublishPayload({ ...snapshot, tags: initialTags, audience: storyAudience });
      if (savedMemoryIdRef.current) {
        await updateMemoryAsync(payload);
        lastSavedSignatureRef.current = signature;
        return { status: 'updated', id: savedMemoryIdRef.current };
      }
      const res: any = await createMemoryAsync(payload);
      const id: string = res?.data?._id ?? res?.data?.data?._id ?? '';
      // Without an id the next save would create the story a second time: fail this one,
      // so the editor stays open and Done tries again.
      if (!id) throw new Error('The story was not created.');
      savedMemoryIdRef.current = id;
      lastSavedSignatureRef.current = signature;
      return { status: 'created', id };
    };
    const next = saveChainRef.current.then(run, run);
    saveChainRef.current = next.catch(() => undefined);
    return next;
  }, [initialTags, storyAudience, createMemoryAsync, updateMemoryAsync]);

  /** Done and close: save, then leave. A failed save keeps the editor open with the story in it. */
  const finishStory = useCallback(async (how: 'done' | 'close') => {
    if (exitingRef.current) return;
    if (isRecording || isTranscribing) {
      toast('Finish your recording first.', 'info');
      return;
    }
    if (anyUploadingRef.current) {
      toast('Still adding your media. One moment.', 'info');
      return;
    }
    exitingRef.current = true;
    editorBridge?.blur();
    Keyboard.dismiss();
    setIsSaving(true);
    let result: StorySaveResult;
    try {
      // Done always writes; close skips a story that hasn't changed.
      result = await saveStory({ force: how === 'done' });
    } catch {
      exitingRef.current = false;
      if (isMountedRef.current) setIsSaving(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast("We couldn't save your story. Please try again.", 'error');
      return;
    }
    const saved = isSavedStory(result);
    if (saved && !isEditing) emitHandedOff('published');
    // Everything handed over from the Overview card was deleted here: the card lets go too,
    // instead of bringing the deleted words back.
    else if (result.status === 'empty' && !isEditing) emitHandedOff('cleared');
    if (result.status === 'created' || result.status === 'updated') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast(isEditing ? 'Story updated.' : 'Story saved.', 'success');
    }
    const toStories = how === 'done' && (lockMode === 'true' || isEditing);
    if (toStories && !router.canGoBack()) router.replace('/(tabs)/stories');
    else if (router.canGoBack()) router.back();
    else router.replace(how === 'done' ? '/(tabs)/stories' : '/(tabs)/overview');
    // The person's first story: the celebration sheet follows once the editor has closed.
    if (result.status === 'created' && !isEditing && isFirstStory(memoriesStats?.stories_count)) {
      void celebrateFirstStory({ memoryId: result.id, title: latestTitleRef.current, email: user?.email });
    }
  }, [isRecording, isTranscribing, toast, editorBridge, saveStory, isEditing, emitHandedOff, lockMode, router, memoriesStats?.stories_count, user?.email]);

  // Leaving the app saves too, so a story survives the app being closed in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // Uploads still running don't hold it back: the text and the media already uploaded
      // are saved now, and Done or close adds the rest.
      if (state !== 'background' || exitingRef.current) return;
      // Offline, the close or Done save queues the story instead.
      void NetInfo.fetch()
        .then((net) => (net.isConnected ? saveStory() : undefined))
        .catch(() => undefined);
    });
    return () => sub.remove();
  }, [saveStory]);

  const handleCancel = useCallback(() => { void finishStory('close'); }, [finishStory]);

  // Android back saves and leaves, as the close X does.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void handleCancel();
      return true;
    });
    return () => sub.remove();
  }, [handleCancel]);

  return (
    <NativeModalSafeAreaBoundary>
      {/* Add story sits on web mobile's album paper; editing keeps the plain page. */}
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {showComposerPaper && <StoryComposerBackdrop />}
      {/* No bottom edge: EditorActionBar places itself against the screen edge or the keyboard. */}
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: showComposerPaper ? 'transparent' : COLORS.background }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>

          {/* ── Header ── */}
          {/* iOS compose bar: close X left, the round Done tick right, in neutral ink like the plus, both 44pt glass. Both save the story. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}>
            <SheetCloseButton onPress={handleCancel} accessibilityLabel="Close and save story" />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SheetDoneButton
                tone="neutral"
                accessibilityLabel="Save story"
                loading={isSaving || anyUploading}
                disabled={!storyCanContinue || isRecording || isTranscribing}
                onPress={() => { void finishStory('done'); }}
              />
            </View>
          </View>

          {/* ── Media uploads, then the title, then the body ──
              One page: attachments, title and body scroll together. */}
            <ScrollView
              ref={storyScrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
              scrollEventThrottle={16}
              onScroll={handleStoryScroll}
              onLayout={handleStoryViewport}
            >
              {/* ── Attachment strip ── */}
              {mediaAttachments.length + documentAttachments.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={{ flexGrow: 0, flexShrink: 0 }}
                  contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row', alignItems: 'center' }}
                >
                  {/* Image / video chips */}
                  {mediaAttachments.map((a, idx) => {
                    const globalIdx = attachments.findIndex(x => x.clientId === a.clientId);
                    const targetIdx = globalIdx >= 0 ? globalIdx : idx;
                    const isVideo = a.mimeType.startsWith('video/');
                    return (
                      <TouchableOpacity key={a.clientId} activeOpacity={0.85}
                        onPress={() => handleOpenAttachmentPreview(targetIdx)}
                        style={{ width: 72, height: 72, borderRadius: 12, overflow: 'hidden', position: 'relative', backgroundColor: COLORS.mediaSurface }}>
                        <Image source={{ uri: a.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                        {/* Play overlay for videos */}
                        {isVideo && !a.isUploading && (
                          <View style={{ ...StyleSheet.absoluteFill, backgroundColor: COLORS.mediaScrim, alignItems: 'center', justifyContent: 'center' }}>
                            <Play size={18} color={COLORS.textInverse} fill={COLORS.textInverse} strokeWidth={0} />
                          </View>
                        )}
                        {a.isUploading && (
                          <View style={{ ...StyleSheet.absoluteFill, backgroundColor: COLORS.mediaScrim, alignItems: 'center', justifyContent: 'center' }}>
                            <ActivityIndicator color={COLORS.textInverse} />
                          </View>
                        )}
                        <TouchableOpacity onPress={(e) => { e.stopPropagation(); handleRemoveAttachment(a.clientId); }}
                          style={{ position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.mediaScrim, alignItems: 'center', justifyContent: 'center' }}>
                          <X size={10} color={COLORS.textInverse} strokeWidth={2.5} />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                  {/* Document chips */}
                  {documentAttachments.map(a => (
                    <View key={a.clientId} style={{ height: 44, backgroundColor: COLORS.fillWeak, borderRadius: 22, borderWidth: 1, borderColor: COLORS.strokeWeaker, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: 180 }}>
                      <FileText size={13} color={COLORS.brand} strokeWidth={1.8} />
                      <Text style={{ ...TYPE.metadata, color: COLORS.textStrong, flexShrink: 1 }} numberOfLines={1}>{a.name}</Text>
                      {a.isUploading
                        ? <ActivityIndicator size="small" color={COLORS.brand} />
                        : (
                          <TouchableOpacity onPress={() => handleRemoveAttachment(a.clientId)} hitSlop={8}>
                            <X size={11} color={COLORS.textWeak} strokeWidth={2} />
                          </TouchableOpacity>
                        )}
                    </View>
                  ))}
                </ScrollView>
              )}

              {/* Voice recordings, shown as on the story page */}
              {voiceAttachments.length > 0 && (
                <VoiceRecordingCards attachments={voiceAttachments} title={title} onRemove={handleRemoveAttachment} />
              )}

              {/* Title */}
              {/* Multiline so long titles wrap. Return still moves to the body
                  instead of adding a line break, and pasted line breaks become spaces. */}
              <View style={{ zIndex: 1 }}>
              <TextInput
                selectionColor={COLORS.brand}
                cursorColor={COLORS.brand}
                ref={titleRef}
                value={title}
                onChangeText={handleTitleChange}
                // No placeholder: the focused caret invites typing, as in Notes.
                accessibilityLabel="Title"
                style={{ ...TYPE.editorTitle, color: COLORS.textStrong, padding: 0, paddingHorizontal: STORY_TEXT_INSET, marginTop: 4, textAlignVertical: 'top' }}
                multiline
                scrollEnabled={false}
                submitBehavior="submit"
                returnKeyType="next"
                autoCapitalize="sentences"
                autoCorrect
                onSubmitEditing={() => richEditorRef.current?.focus()}
              />
              </View>

              {/* WYSIWYG body — takes all remaining vertical space. */}
              {isDraftLoaded ? (
                <>
                  {/* The gap between the title and the story also starts typing in the story. */}
                  <Pressable accessible={false} onPress={() => richEditorRef.current?.focus()} style={{ height: STORY_TITLE_GAP }} />
                  <View onLayout={handleStoryBodyLayout}>
                    <StoryRichEditor
                      ref={richEditorRef}
                      initialContent={storyBody}
                      onChange={handleStoryBodyChange}
                      onBridgeReady={handleBridgeReady}
                      transparent={showComposerPaper}
                      autoHeight
                      onCaret={handleStoryCaret}
                    />
                  </View>
                  {/* OpenGraph link preview cards */}
                  <LinkPreviews variant="composer" text={storyLinkText.split('\n').filter(url => !dismissedLinks.includes(url)).join('\n')} onRemove={url => setDismissedLinks(previous => [...previous, url])} style={{ marginHorizontal: 20, marginBottom: 8 }} />
                </>
              ) : (
                <View style={{ minHeight: 200, alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator color={COLORS.brand} />
                </View>
              )}
              {/* The rest of the page: tapping below the story writes at the end of it. */}
              <Pressable
                accessible={false}
                onPress={() => richEditorRef.current?.focus()}
                style={{ flexGrow: 1, minHeight: STORY_CARET_MARGIN * 4 }}
              />
            </ScrollView>

          {/* ── Action bar: ⊕ upload + inline formatting tools ── */}
          {(dictationError || isTranscribing) && (
            <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>
              {isTranscribing ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><ActivityIndicator color={COLORS.textBase} /><Text accessibilityLiveRegion="polite" style={{ ...TYPE.bodySmall, color: COLORS.textBase }}>Adding recording…</Text></View> : <Text accessibilityRole="alert" style={{ ...TYPE.bodySmall, color: COLORS.error }}>{dictationError}</Text>}
              {canRetry && <View style={{ flexDirection: 'row', gap: 12 }}>
                <Button variant="secondary" size="sm" style={{ flex: 1 }} onPress={() => { void retryRecording(); }}>Retry adding recording</Button>
                <Button variant="ghost" size="sm" onPress={() => { void discardRecording(); }}>Discard recording</Button>
              </View>}
            </View>
          )}
          {isRecording && <StoryRecordingPanel starting={isStarting} levels={recordingLevels} seconds={recDuration} onCancel={handleCancelDictation} onStop={handleStopDictation} />}
          <EditorActionBar
            placesOwnBottom
            onPhoto={handleImagePicker}
            onCamera={handleOpenCamera}
            onAudio={handleVoice}
            audioDisabled={isTranscribing || canRetry}
            onFile={handleAudioFile}
            isRecording={isRecording}
            editor={editorBridge}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
      </View>

      {/* Media previewer */}
      <MediaPreviewModal
        visible={previewVisible}
        attachments={previewAttachments}
        initialIndex={previewIndex}
        onClose={() => setPreviewVisible(false)}
        onRemove={(clientId) => {
          Haptics.selectionAsync();
          setAttachments(prev => prev.filter(a => a.clientId !== clientId));
          if (attachments.length <= 1) setPreviewVisible(false);
        }}
      />

      {/* Camera capture — photo + video via expo-camera CameraView */}
      <CameraCaptureModal
        visible={cameraVisible}
        onClose={() => setCameraVisible(false)}
        onCapture={handleCameraCapture}
      />

    </NativeModalSafeAreaBoundary>
  );
}
