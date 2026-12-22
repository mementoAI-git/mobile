import React from 'react';
import { View } from 'react-native';
import { Avatar } from './Avatar';
import { useUserStore } from '@/store';
import { useProfile } from '@/hooks/queries/use-profile';
import { useThemeColors } from '@/hooks/use-theme-colors';

/**
 * The signed-in person's photo, from the same fresh profile in every header,
 * so a new picture shows everywhere as soon as it's saved.
 */
export function AccountAvatar({ size = 40 }: { size?: number }) {
  const COLORS = useThemeColors();
  const user = useUserStore((s) => s.user);
  const { data: profile } = useProfile();
  const account = profile || user;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.fillWeak }}>
      <Avatar
        uri={account?.picture_url || account?.picture}
        userId={account?._id}
        seed={account?.email}
        name={account?.fullname || account?.first_name || account?.email}
        size={size > 64 ? 'xl' : 'md'}
        className="h-full w-full rounded-full border-0"
      />
    </View>
  );
}
