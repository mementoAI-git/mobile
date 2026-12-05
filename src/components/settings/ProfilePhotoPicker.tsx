import React, { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from '@/lib/haptics';
import Camera from 'lucide-react-native/icons/camera';
import { TouchableOpacity } from '@/components/ui/Touchable';
import { Avatar } from '@/components/ui';
import { toast } from '@/components/ui/Toast';
import { requestLibraryPickerAccess, launchLibraryPicker } from '@/features/media/library-picker-access';
import { showPermissionRecoveryAlert } from '@/lib/show-permission-recovery-alert';
import { useUploadProfilePicture } from '@/hooks/mutations/use-profile-mutation';
import { useProfile } from '@/hooks/queries/use-profile';
import { useThemeColors } from '@/hooks/use-theme-colors';

/** Pick a new photo from the library and upload it as the profile picture. */
export function useProfilePhotoPicker() {
  const uploadProfilePicture = useUploadProfilePicture();
  const [localUri, setLocalUri] = useState<string | null>(null);

  const pick = useCallback(async () => {
    Haptics.selectionAsync();
    const permission = await requestLibraryPickerAccess();
    if (permission.status !== 'granted') {
      showPermissionRecoveryAlert({
        permission,
        title: 'Your photos are tucked away',
        description: 'Allow photo access to choose a profile picture.',
        settingsDescription: 'Photo access is turned off in Settings. Turn it back on to choose a profile picture.',
      });
      return;
    }

    const result = await launchLibraryPicker({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled || !result.assets.length) return;
    const asset = result.assets[0];
    setLocalUri(asset.uri);

    try {
      await uploadProfilePicture.mutateAsync({
        uri: asset.uri,
        name: asset.fileName ?? `avatar_${Date.now()}.jpg`,
        type: asset.mimeType ?? 'image/jpeg',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast('Profile photo updated.', 'success');
    } catch (error: any) {
      toast(error?.message || 'Could not upload profile photo. Try again.', 'error');
    }
  }, [uploadProfilePicture]);

  return { pick, localUri, isUploading: uploadProfilePicture.isPending };
}

/** The profile photo with an orange camera badge; tapping it changes the photo. */
export function ProfilePhotoPicker({
  size = 96,
  picker,
}: {
  size?: number;
  /** Share one picker with a "Change profile photo" link beside it; otherwise it makes its own. */
  picker?: ReturnType<typeof useProfilePhotoPicker>;
}) {
  const COLORS = useThemeColors();
  const { data: profile } = useProfile();
  const ownPicker = useProfilePhotoPicker();
  const { pick, localUri, isUploading } = picker ?? ownPicker;
  const displayName = profile?.fullname?.trim()
    || `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim()
    || profile?.nickname
    || 'Your account';
  const badge = Math.round(size / 3);

  return (
    <TouchableOpacity
      onPress={pick}
      activeOpacity={0.82}
      disabled={isUploading}
      accessibilityRole="button"
      accessibilityLabel="Change profile photo"
      style={{ position: 'relative' }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          backgroundColor: COLORS.fillWeak,
          borderWidth: 2,
          borderColor: COLORS.strokeWeaker,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Avatar
          uri={localUri || profile?.picture_url || profile?.picture}
          userId={profile?._id} seed={profile?.email}
          name={displayName}
          size="xl"
          className="w-full h-full border-0"
        />
        {isUploading && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0,0,0,0.4)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ActivityIndicator color={COLORS.textInverse} size="small" />
          </View>
        )}
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          backgroundColor: COLORS.brand,
          borderWidth: 2,
          borderColor: COLORS.card,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: COLORS.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 4,
          elevation: 2,
        }}
      >
        <Camera size={Math.round(badge / 2)} color={COLORS.textInverse} strokeWidth={2} />
      </View>
    </TouchableOpacity>
  );
}
