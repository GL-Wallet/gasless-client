import { api } from '@/kernel/api'
import { retryReads } from '@/shared/lib/net/retry'
import { useQuery } from '@tanstack/react-query'

/** Friends read for the all-time total. Above this the total is a lower bound. */
const MAX_FRIENDS = 100

/**
 * All-time referral earnings in TRX: the sum of every friend's total reward.
 * The backend has no total endpoint, so this reads the friends list once (one
 * page of up to 100). Read-only; the claim flow does not use it.
 */
export function useReferralEarned(userId: string | undefined, invited: number | undefined) {
  const limit = Math.min(Math.max(invited ?? 0, 1), MAX_FRIENDS)
  const query = useQuery({
    queryKey: ['referral', 'earned', userId, limit],
    queryFn: () => api.getReferrals(userId!, { page: 1, limit }),
    enabled: !!userId && invited !== undefined && invited > 0,
    select: list => (list ?? []).reduce(
      // Same field choice as the friends list rows.
      (sum, friend) => sum + (friend.isPartner ? (friend.totalPartnerReward ?? 0) : friend.totalReward),
      0,
    ),
    retry: retryReads(1),
  })
  return {
    /** 0 with no friends, undefined while loading. */
    value: invited === 0 ? 0 : query.data,
    isLoading: invited === undefined || (invited > 0 && query.isLoading),
    isError: query.isError,
    /** More friends than were read: the value is "at least". */
    isPartial: (invited ?? 0) > MAX_FRIENDS,
  }
}
