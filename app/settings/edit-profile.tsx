import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { EditProfileForm } from '@/components/settings/EditProfileForm';

/** Presented as a native sheet (see app/settings/_layout.tsx). */
export default function EditProfileScreen() {
  const router = useRouter();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings/profile');
  }, [router]);
  return <EditProfileForm onClose={close} />;
}
