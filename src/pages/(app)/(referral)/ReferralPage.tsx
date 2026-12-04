import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import {
  RewardsFaq,
  RewardsFriends,
  RewardsHero,
  RewardsMore,
  RewardsStats,
  RewardsSteps,
  useFetchReferrals,
  useReferralEarned,
  useReferralSummary,
} from '@/features/referral'
import { api } from '@/kernel/api'
import { hapticNotify } from '@/shared/lib/telegram'
import { TabBar } from '@/widgets/tab-bar'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

/**
 * Rewards tab (spec 014, Walt ref-26/27): the concrete reward and Share first,
 * then your numbers and the claim, how it works, friends, later rewards, FAQ
 * and terms. Claim, paging and data hooks are the same as before the redesign.
 */
export function ReferralPage() {
  const { t } = useTranslation()
  const [isClaimLoading, setIsClaimLoading] = useState(false)
  const [claimError, setClaimError] = useState<unknown>(null)

  const currentPage = useRef<number>(1)
  const limit = useRef<number>(4)

  const {
    referralList,
    hasMoreReferrals,
    isLoading,
    error: listError,
    fetchReferralList,
    fetchNextReferrals,
  } = useFetchReferrals({ currentPage, pageSize: limit })

  const wallet = useWallet()
  const user = useUser()
  const queryClient = useQueryClient()
  const summary = useReferralSummary(user?.id)
  const reward = summary.reward.data
  const minRewardLimit = summary.limit.data
  const earned = useReferralEarned(user?.id, summary.count.data)

  const handleClaimReward = useCallback(async () => {
    if (!user || !minRewardLimit || (reward && reward < minRewardLimit))
      return

    try {
      setIsClaimLoading(true)
      setClaimError(null)
      await api.claimReward(user.id, { address: wallet.address })
      await fetchReferralList()
      hapticNotify('success')
      toast.success(t('referral.state.claimSuccess', 'Reward claimed'))
      await summary.reward.refetch()
      void queryClient.invalidateQueries({ queryKey: ['referral', 'earned'] })
    }
    catch (error) {
      hapticNotify('error')
      setClaimError(error)
    }
    finally {
      setIsClaimLoading(false)
    }
  }, [user, minRewardLimit, reward, wallet.address, fetchReferralList, summary.reward, queryClient, t])

  useEffect(() => {
    if (!user)
      return
    fetchReferralList()
  }, [user, fetchReferralList])

  const loadError = summary.reward.error ?? summary.limit.error ?? undefined
  const retryLoad = () => {
    if (summary.reward.isError)
      summary.reward.refetch()
    if (summary.limit.isError)
      summary.limit.refetch()
  }

  return (
    <div className="flex w-full flex-col gap-6 [&>section]:!m-0">
      <RewardsHero userId={user?.id} />

      <RewardsStats
        invited={summary.count.data}
        earned={earned.isError ? undefined : earned.value}
        earnedPartial={earned.isPartial}
        toClaim={reward}
        minClaim={minRewardLimit}
        loading={{
          invited: summary.count.data === undefined && !summary.count.isError,
          earned: earned.value === undefined && !earned.isError && !summary.count.isError,
          toClaim: reward === undefined && !summary.reward.isError,
        }}
        loadError={loadError}
        onRetryLoad={retryLoad}
        claimError={claimError}
        claiming={isClaimLoading}
        onClaim={handleClaimReward}
      />

      <RewardsSteps minClaim={minRewardLimit} />

      <RewardsFriends
        friends={referralList}
        isLoading={isLoading}
        hasMore={hasMoreReferrals}
        error={listError}
        onMore={fetchNextReferrals}
        onRetry={fetchReferralList}
      />

      <RewardsMore />

      <RewardsFaq minClaim={minRewardLimit} />

      <TabBar />
    </div>
  )
}
