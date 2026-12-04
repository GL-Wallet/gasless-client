import { api } from '@/kernel/api'
import { retryReads } from '@/shared/lib/net/retry'
import { useQuery } from '@tanstack/react-query'

/**
 * Reward, payout limit and invited count for the referral screen.
 * Each value has its own loading/error state so the UI never shows a blank.
 */
export function useReferralSummary(userId: string | undefined) {
  const reward = useQuery({
    queryKey: ['referral', 'reward', userId],
    queryFn: () => api.getTotalReward(userId!),
    enabled: !!userId,
    retry: retryReads(1),
  })
  const limit = useQuery({
    queryKey: ['referral', 'limit'],
    queryFn: () => api.getRewardLimit(),
    retry: retryReads(1),
  })
  const count = useQuery({
    queryKey: ['referral', 'count', userId],
    queryFn: () => api.getReferralsCount(userId!),
    enabled: !!userId,
    retry: retryReads(1),
  })

  return { reward, limit, count }
}
