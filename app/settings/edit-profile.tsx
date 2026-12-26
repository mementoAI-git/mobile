import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { EditProfileForm, type EditProfileFocus } from '@/components/settings/EditProfileForm';

const FOCUSABLE: EditProfileFocus[] = ['name', 'nickname', 'birthday', 'phone', 'country', 'location'];

/** Presented as a native sheet (see app/settings/_layout.tsx). `?focus=` opens on that field. */
export default function EditProfileScreen() {
  const router = useRouter();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings/profile');
  }, [router]);
  const field = FOCUSABLE.find((name) => name === focus);
  return <EditProfileForm onClose={close} focus={field} />;
}
