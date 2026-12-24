import { useThemeColors } from '@/hooks/use-theme-colors';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Check from 'lucide-react-native/icons/check';
import Paperclip from 'lucide-react-native/icons/paperclip';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import X from 'lucide-react-native/icons/x';
import * as Haptics from '@/lib/haptics';
import * as ImagePicker from 'expo-image-picker';
import { requestLibraryPickerAccess, launchLibraryPicker } from '@/features/media/library-picker-access';
import { useRouter } from 'expo-router';
import { Button, ResponsiveScreen, Spinner } from '@/components/ui';
import { SettingsListGroup, SettingsListRow } from '@/components/settings/SettingsList';
import type { SelectOption } from '@/components/ui/Select';
import { toast } from '@/components/ui/Toast';
import { SettingsSubpageHeader } from '@/components/settings/SettingsSubpageHeader';
import { useFeedbackMutation, type FeedbackType } from '@/hooks/mutations/use-feedback-mutation';
import { useFileUpload } from '@/hooks/mutations/use-file-upload';
import { isPermissionGranted } from '@/lib/permission-recovery';
import { showPermissionRecoveryAlert } from '@/lib/show-permission-recovery-alert';
import { useUiStore, useUserStore } from '@/store';
import { TYPE } from '@/constants/typography';
import { getSheetActionsBottomPadding } from '@/features/layout/sheet-safe-area';
import { DISCORD_URL, SUPPORT_EMAIL, X_URL } from '@/lib/community-links';


// Same choices as web; values are the API's feedback types.
const FEEDBACK_OPTIONS: (SelectOption & { value: FeedbackType })[] = [
  { label: 'Bugs', value: 'Bug' },
  { label: 'Feature requests', value: 'Feature Request' },
  { label: 'General feedback', value: 'General Feedback' },
];

type AttachmentStatus = 'uploading' | 'uploaded' | 'failed';

interface FeedbackAttachment {
  clientId: string;
  uri: string;
  name: string;
  mimeType: string;
  progress: number;
  status: AttachmentStatus;
  fileId: string | null;
}

export default function FeedbackSettingsScreen() {
  const COLORS = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useUserStore((state) => state.user);
  const openSheet = useUiStore((state) => state.openSheet);
  const uploadFile = useFileUpload();
  const submitFeedback = useFeedbackMutation();
  const [type, setType] = useState<FeedbackType>(FEEDBACK_OPTIONS[0].value);
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<FeedbackAttachment[]>([]);
  const isMountedRef = useRef(true);

  useEffect(() => () => {
    isMountedRef.current = false;
  }, []);

  const handleBack = useCallback(() => {
    Haptics.selectionAsync();
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [router]);

  const uploadAttachment = useCallback(async (attachment: FeedbackAttachment) => {
    if (isMountedRef.current) {
      setAttachments((current) => current.map((item) => (
        item.clientId === attachment.clientId
          ? { ...item, status: 'uploading', progress: 0 }
          : item
      )));
    }

    try {
      const uploaded = await uploadFile.mutateAsync({
        uri: attachment.uri,
        name: attachment.name,
        type: attachment.mimeType,
        onProgress: (progress) => {
          if (!isMountedRef.current) return;
          setAttachments((current) => current.map((item) => (
            item.clientId === attachment.clientId ? { ...item, progress } : item
          )));
        },
      });
      if (!isMountedRef.current) return;
      setAttachments((current) => current.map((item) => (
        item.clientId === attachment.clientId
          ? { ...item, status: 'uploaded', progress: 100, fileId: uploaded._id }
          : item
      )));
    } catch {
      if (!isMountedRef.current) return;
      setAttachments((current) => current.map((item) => (
        item.clientId === attachment.clientId
          ? { ...item, status: 'failed', progress: 0, fileId: null }
          : item
      )));
    }
  }, [uploadFile]);

  const handlePickImages = useCallback(async () => {
    const permission = await requestLibraryPickerAccess();
    if (!isPermissionGranted(permission)) {
      showPermissionRecoveryAlert({
        permission,
        title: 'Screenshots are tucked away',
        description: 'Allow photo access to attach screenshots to your feedback.',
        settingsDescription: 'Photo access is turned off in Settings. Turn it back on to attach screenshots.',
      });
      return;
    }

    const result = await launchLibraryPicker({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });
    if (result.canceled || !result.assets.length) return;

    const picked = result.assets.map((asset, index): FeedbackAttachment => ({
      clientId: `feedback-${Date.now()}-${index}`,
      uri: asset.uri,
      name: asset.fileName ?? `screenshot-${index + 1}.jpg`,
      mimeType: asset.mimeType ?? 'image/jpeg',
      progress: 0,
      status: 'uploading',
      fileId: null,
    }));
    if (!isMountedRef.current) return;
    setAttachments((current) => [...current, ...picked]);
    await Promise.allSettled(picked.map(uploadAttachment));
  }, [uploadAttachment]);

  const removeAttachment = useCallback((clientId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setAttachments((current) => current.filter((item) => item.clientId !== clientId));
  }, []);

  const retryUpload = useCallback((clientId: string) => {
    const attachment = attachments.find((item) => item.clientId === clientId);
    if (attachment) uploadAttachment(attachment);
  }, [attachments, uploadAttachment]);

  const openLink = useCallback((url: string) => {
    Haptics.selectionAsync();
    Linking.openURL(url).catch(() => toast('We couldn’t open that link. Please try again.', 'error'));
  }, []);

  const typeLabel = FEEDBACK_OPTIONS.find((option) => option.value === type)?.label ?? '';
  const chooseType = useCallback(() => {
    openSheet('select', {
      title: 'Type',
      value: type,
      options: FEEDBACK_OPTIONS,
      onValueChange: (value: string) => setType(value as FeedbackType),
    });
  }, [openSheet, type]);

  const hasPendingUpload = attachments.some((item) => item.status === 'uploading');
  const hasFailedUpload = attachments.some((item) => item.status === 'failed');
  const canSubmit = Boolean(message.trim()) && !hasPendingUpload && !hasFailedUpload && !submitFeedback.isPending;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    try {
      await submitFeedback.mutateAsync({
        type,
        message: message.trim(),
        email: user?.email ?? '',
        screenshots: attachments.flatMap((item) => item.fileId ? [item.fileId] : []),
      });
      toast('Thanks. Your feedback is on its way.', 'success');
      if (router.canGoBack()) router.back();
      else router.replace('/settings');
    } catch {
      toast('We couldn’t send your feedback. Please try again.', 'error');
    }
  }, [attachments, canSubmit, message, router, submitFeedback, type, user?.email]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }} edges={['top']}>
      <SettingsSubpageHeader title="Send" accent="feedback" onBack={handleBack} />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? -insets.bottom + 8 : 0}
      >
        <ResponsiveScreen maxWidth={720}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 24, gap: 24 }}
          >
            {/* Web's Swift feedback page: type and message share one tray, screenshots get a row. */}
            <SettingsListGroup>
              <SettingsListRow label="Type" value={typeLabel} onPress={chooseType} accessibilityLabel={`Type, ${typeLabel}`} />
              <TextInput
                accessibilityLabel="Message"
                value={message}
                onChangeText={setMessage}
                placeholder="What happened, or what would you like to see?"
                placeholderTextColor={COLORS.textMuted}
                multiline
                textAlignVertical="top"
                style={{ ...TYPE.input, minHeight: 160, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, color: COLORS.textStrong }}
              />
            </SettingsListGroup>

            <View style={{ gap: 12 }}>
              <SettingsListGroup footer="Choose images from your photos.">
                <SettingsListRow
                  label="Add screenshots"
                  onPress={handlePickImages}
                  showChevron={false}
                  trailing={<Paperclip size={18} color={COLORS.textMuted} />}
                />
              </SettingsListGroup>

              {attachments.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {attachments.map((attachment) => (
                    <View key={attachment.clientId} style={{ width: '47%', flexGrow: 1, maxWidth: '50%', gap: 6 }}>
                      <View
                        style={{
                          aspectRatio: 16 / 9,
                          borderRadius: 8,
                          overflow: 'hidden',
                          borderWidth: 1,
                          borderColor: COLORS.strokeWeak,
                          backgroundColor: COLORS.fillWeak,
                        }}
                      >
                        <Image source={{ uri: attachment.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                        {attachment.status === 'uploading' ? (
                          <View
                            accessibilityRole="progressbar"
                            accessibilityLabel={`Uploading ${attachment.name}`}
                            style={{
                              position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
                              flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                              backgroundColor: COLORS.mediaSurface,
                            }}
                          >
                            <Spinner size="small" color={COLORS.mediaText} />
                            <Text style={{ ...TYPE.metadata, color: COLORS.mediaText }}>{attachment.progress}%</Text>
                          </View>
                        ) : null}
                        {attachment.status === 'failed' ? (
                          <TouchableOpacity
                            onPress={() => retryUpload(attachment.clientId)}
                            accessibilityRole="button"
                            accessibilityLabel={`Retry uploading ${attachment.name}`}
                            style={{
                              position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
                              flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                              backgroundColor: COLORS.mediaSurface,
                            }}
                          >
                            <RotateCcw size={16} color={COLORS.mediaText} />
                            <Text style={{ ...TYPE.metadata, color: COLORS.mediaText }}>Retry</Text>
                          </TouchableOpacity>
                        ) : null}
                        {attachment.status === 'uploaded' ? (
                          <View
                            accessibilityLabel="Uploaded"
                            style={{ position: 'absolute', left: 6, bottom: 6, padding: 4, borderRadius: 999, backgroundColor: COLORS.success }}
                          >
                            <Check size={12} color={COLORS.textInverse} strokeWidth={3} />
                          </View>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => removeAttachment(attachment.clientId)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${attachment.name}`}
                          style={{
                            position: 'absolute', top: 6, right: 6,
                            width: 28, height: 28, borderRadius: 14,
                            alignItems: 'center', justifyContent: 'center',
                            backgroundColor: COLORS.background,
                          }}
                        >
                          <X size={16} color={COLORS.textStrong} />
                        </TouchableOpacity>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{ ...TYPE.metadata, color: attachment.status === 'failed' ? COLORS.error : COLORS.textWeak }}
                      >
                        {attachment.status === 'failed' ? 'Upload failed' : attachment.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>

            {/* Same places web's account menu points to: email, Discord and X. */}
            <SettingsListGroup accessibilityLabel="Other ways to reach us">
              <SettingsListRow label="Email us" value={SUPPORT_EMAIL} onPress={() => openLink(`mailto:${SUPPORT_EMAIL}`)} />
              <SettingsListRow label="Join us on Discord" onPress={() => openLink(DISCORD_URL)} />
              <SettingsListRow label="Follow us on X" onPress={() => openLink(X_URL)} />
            </SettingsListGroup>
          </ScrollView>

          {/* Pinned to the bottom, 8px above the home indicator; rises with the keyboard. */}
          <View style={{ paddingTop: 12, paddingBottom: getSheetActionsBottomPadding(insets.bottom) }}>
            <Button
              size="lg"
              rounded="full"
              className="h-14 w-full"
              onPress={handleSubmit}
              disabled={!canSubmit}
              loading={submitFeedback.isPending}
            >
              {submitFeedback.isPending ? 'Sending…' : 'Send feedback'}
            </Button>
          </View>
        </ResponsiveScreen>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
