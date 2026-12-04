import type { UserData } from '@/entities/user'
import { api } from '@/kernel/api'
import { retryReads } from '@/shared/lib/net/retry'
import { useQuery } from '@tanstack/react-query'

/** Page size for reading the whole friends list. */
const PAGE = 100
/** Safety cap: a referrer with more friends sees the first this many (totals become "at least"). */
export const MAX_FRIENDS = 2000

/** What a friend earned you: the partner grid for partners, like the friends rows. */
export function friendEarned(friend: UserData): number {
  return friend.isPartner ? (friend.totalPartnerReward ?? 0) : friend.totalReward
}

/**
 * Every invited friend, read page by page (the API pages, it has no search or
 * sort): the Rewards totals, the top earners and the All friends screen share it.
 */
export function useAllReferrals(userId: string | undefined, invited: number | undefined) {
  const want = Math.min(invited ?? 0, MAX_FRIENDS)
  const query = useQuery({
    queryKey: ['referral', 'all', userId, want],
    queryFn: async () => {
      const all: UserData[] = []
      for (let page = 1; all.length < want; page++) {
        const chunk = (await api.getReferrals(userId!, { page, limit: PAGE })) ?? []
        all.push(...chunk)
        if (chunk.length < PAGE)
          break
      }
      return all
    },
    enabled: !!userId && want > 0,
    retry: retryReads(1),
    staleTime: 30_000,
  })
  return {
    /** [] with no friends, undefined while loading. */
    friends: invited === 0 ? [] as UserData[] : query.data,
    isLoading: invited === undefined || (want > 0 && query.isLoading),
    isError: query.isError,
    refetch: query.refetch,
    /** More friends than were read. */
    isPartial: (invited ?? 0) > MAX_FRIENDS,
  }
}
