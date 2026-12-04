import { useMutation, useQueryClient } from '@tanstack/react-query';
import { put } from '@/api/mutations';
import endpoint from '@/api/endpoint';
import { queryKeys } from '@/constants/query-keys';
import type { ProfileUpdatePayload } from '@/features/account/profile-form';
import { useAuthStore, useUserStore } from '@/store';
import type { IUser } from '@/types';

import client from '@/api/client';
import { profilePictureFromUpload } from '@/features/account/profile-picture';

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: ProfileUpdatePayload) => {
      const { context, ...profileData } = payload;
      // About me saves on its own, so a context-only payload skips the profile PUT.
      const hasProfileFields = Object.keys(profileData).length > 0;
      const [profileRes] = await Promise.all([
        hasProfileFields ? put<IUser>(endpoint.profile, profileData) : Promise.resolve(undefined),
        context?.self_description !== undefined
          ? put(endpoint.persona, { self_description: context.self_description })
          : Promise.resolve(undefined),
      ]);
      return profileRes;
    },
    onSuccess: (response, payload) => {
      const current = queryClient.getQueryData<IUser>(queryKeys.profile);
      const returnedProfile = response?.data;
      const updatedContext = {
        ...(current?.context && typeof current.context === 'object' ? current.context : {}),
        ...(payload.context && typeof payload.context === 'object' ? payload.context : {}),
      };
      const updated = {
        ...current,
        ...payload,
        ...(returnedProfile && typeof returnedProfile === 'object' ? returnedProfile : {}),
        context: updatedContext,
      } as IUser;

      queryClient.setQueryData(queryKeys.profile, updated);
      if (updatedContext.self_description !== undefined) {
        queryClient.setQueryData(queryKeys.userContext, (context: any) => ({
          ...(context && typeof context === 'object' ? context : {}),
          self_description: updatedContext.self_description,
        }));
        queryClient.setQueryData(queryKeys.persona, (persona: any) => persona ? {
          ...persona,
          self_description: updatedContext.self_description,
        } : persona);
      }
      const storedUser = useUserStore.getState().user;
      if (storedUser) {
        useUserStore.getState().setUser({ ...storedUser, ...updated });
      }
      const sessionUser = useAuthStore.getState().user;
      if (sessionUser) useAuthStore.getState().updateUser({ ...sessionUser, ...updated });
      queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
}

export function useUploadProfilePicture() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ uri, name, type }: { uri: string; name?: string; type?: string }) => {
      const formData = new FormData();
      formData.append('file', {
        uri,
        name: name ?? `avatar_${Date.now()}.jpg`,
        type: type ?? 'image/jpeg',
      } as any);

      const response = await client.post<{ data: any }>(
        endpoint.uploadPicture,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      return response.data;
    },
    onSuccess: (response) => {
      const { picture, picture_url } = profilePictureFromUpload(response?.data);
      if (picture) {
        // Only the picture changes. The response is the uploaded file's record; spreading it
        // into the profile overwrote the account's own _id and name with the file's.
        const current = queryClient.getQueryData<IUser>(queryKeys.profile);
        if (current) queryClient.setQueryData(queryKeys.profile, { ...current, picture, picture_url });
        const storedUser = useUserStore.getState().user;
        if (storedUser) useUserStore.getState().setUser({ ...storedUser, picture, picture_url });
        const sessionUser = useAuthStore.getState().user;
        if (sessionUser) useAuthStore.getState().updateUser({ ...sessionUser, picture, picture_url });
      }
      // Confirm from the server either way.
      queryClient.invalidateQueries({ queryKey: queryKeys.profile });
    },
  });
}
