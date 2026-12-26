import { useQuery } from '@tanstack/react-query';
import { fetchEntity } from '@/api/domain-fetchers';
import endpoint from '@/api/endpoint';
import { queryKeys } from '@/constants/query-keys';
import { useAuthStore } from '@/store';
import { syncAuthenticatedUser } from '@/features/auth/session-coordinator';
import { syncCompanionFromAccount } from '@/features/chat/account-companion-sync';
import type { IUser } from '@/types';

export function useProfile() {
  const token = useAuthStore((s) => s.token);

  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: async () => {
      const profile = await fetchEntity<IUser>(endpoint.profile);
      if (profile) {
        // Use getState() (imperative read) so this queryFn does NOT subscribe
        // to useUserStore reactively — avoids triggering a re-render loop on
        // every background refetch.
        const synced = syncAuthenticatedUser(profile);
        syncCompanionFromAccount(synced);
        return synced;
      }
      return profile;
    },
    enabled: !!token,
    staleTime: 60_000,
  });
}
