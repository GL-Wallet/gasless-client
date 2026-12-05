import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import {
  friendEarned,
  joinedThisMonth,
  RewardsClaimCard,
  RewardsFaq,
  RewardsHero,
  RewardsHowRow,
  RewardsMore,
  RewardsShareRow,
  RewardsSteps,
  RewardsTiles,
  useAllReferrals,
  useReferralSummary,
  useRewardsLayout,
} from '@/features/referral'
// Direct module, not the barrel: the friend list also renders the friends page, and a
// barrel re-export crossing two lazy page chunks is a chunk cycle (Rollup warning).
import { RewardsTopFriends } from '@/features/referral/ui/RewardsFriendsList'
import { api } from '@/kernel/api'
import { getErrorInfo } from '@/shared/lib/api-error'
import { celebrate } from '@/shared/lib/celebrate'
import { hapticNotify } from '@/shared/lib/telegram'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { useUsdPrices } from '@/widgets/wallet-home/model'

/**
 * Rewards tab (spec 014, Walt ref-26/27), adaptive (owner 2026-12-04: "for users
 * who already have something, don't show the explanation"):
 * - new referrer (no friends, nothing earned): the hero with Share, how it works, FAQ;
 * - active referrer (1+ friend or any TRX): rewards first, the claim card, three
 *   numbers, the invite link, friends, and "How rewards work" folded into a sheet.
 * Claim, paging and data hooks are the same as before the redesign.
 */
export function ReferralPage() {
  const { t, i18n } = useTranslation()
  const [isClaimLoading, setIsClaimLoading] = useState(false)
  const [claimError, setClaimError] = useState<unknown>(null)

  const wallet = useWallet()
  const user = useUser()
  const queryClient = useQueryClient()
  const summary = useReferralSummary(user?.id)
  const reward = summary.reward.data
  const minRewardLimit = summary.limit.data
  // The whole friends list (paged reads): the totals, this month and the top earners.
  const all = useAllReferrals(user?.id, summary.count.data)
  const earnedTotal = all.friends?.reduce((sum, f) => sum + friendEarned(f), 0)

  const handleClaimReward = useCallback(async (): Promise<boolean> => {
    // No wallet (still hydrating): there is nowhere to send the reward yet.
    if (!user || !wallet || !minRewardLimit || (reward && reward < minRewardLimit))
      return false

    try {
      setIsClaimLoading(true)
      setClaimError(null)
      await api.claimReward(user.id, { address: wallet.address })
      // The claim hero leaves (nothing left to claim): one success moment here.
      void celebrate()
      toast.success(t('rewards.claimedNote', { defaultValue: '{{amount}} TRX sent to this wallet', amount: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(reward ?? 0) }), { id: 'rewards-claimed' })
      await summary.reward.refetch()
      void queryClient.invalidateQueries({ queryKey: ['referral', 'all'] })
      return true
    }
    catch (error) {
      hapticNotify('error')
      setClaimError(error)
      return false
    }
    finally {
      setIsClaimLoading(false)
    }
  }, [user, wallet, minRewardLimit, reward, summary.reward, queryClient, t, i18n.language])

  const loadError = summary.reward.error ?? summary.limit.error ?? undefined
  const retryLoad = () => {
    if (summary.reward.isError)
      summary.reward.refetch()
    if (summary.limit.isError)
      summary.limit.refetch()
  }

  const prices = useUsdPrices()

  // Active as soon as any number says so; undefined while the numbers load.
  const known = summary.count.data !== undefined && reward !== undefined
  const anyActive = (summary.count.data ?? 0) > 0 || (reward ?? 0) > 0 || (earnedTotal ?? 0) > 0
  const active = useRewardsLayout(anyActive ? true : known ? false : undefined)

  if (!active) {
    return (
      <div className="walt-rewards flex w-full flex-col [&>section]:!m-0" data-rewards-layout="new">
        <RewardsHero userId={user?.id} />
        {/* The numbers did not load: say so (the explanation below still helps). */}
        {(loadError || summary.count.isError) && (
          <ErrorPlaceholder
            title={t('referral.state.loadErrorTitle', 'Couldn\'t load your reward')}
            description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
            error={getErrorInfo(loadError ?? summary.count.error)}
            onRetry={() => {
              retryLoad()
              if (summary.count.isError)
                void summary.count.refetch()
            }}
          />
        )}
        <RewardsSteps minClaim={minRewardLimit} />
        <RewardsMore />
        <RewardsFaq minClaim={minRewardLimit} />
      </div>
    )
  }

  const thisMonth = joinedThisMonth(all.friends)
  const canClaim = reward !== undefined && !!minRewardLimit && minRewardLimit > 0 && reward >= minRewardLimit
  return (
    <div className="walt-rewards walt-rewards--active flex w-full flex-col [&>section]:!m-0" data-rewards-layout="active">
      {/* The claim hero only when the reward reaches the server's minimum (GET /referral/limit);
          below it the invite hero, with the progress to the minimum under the numbers. */}
      {canClaim || loadError
        ? (
            <RewardsClaimCard
              toClaim={reward}
              minClaim={minRewardLimit}
              trxUsd={prices.TRX}
              loading={false}
              loadError={loadError}
              onRetryLoad={retryLoad}
              claimError={claimError}
              claiming={isClaimLoading}
              onClaim={handleClaimReward}
            />
          )
        : <RewardsHero userId={user?.id} />}

      <RewardsTiles
        invited={summary.count.data}
        earned={all.isError ? undefined : earnedTotal}
        earnedPartial={all.isPartial}
        thisMonth={thisMonth}
        progress={!canClaim && reward !== undefined && minRewardLimit
          ? { have: reward, min: minRewardLimit, first: (earnedTotal ?? 0) <= reward }
          : undefined}
        loading={{
          invited: summary.count.data === undefined && !summary.count.isError,
          earned: earnedTotal === undefined && !all.isError && !summary.count.isError,
          thisMonth: thisMonth === undefined && !all.isError && !summary.count.isError,
        }}
      />

      <RewardsShareRow userId={user?.id} />

      <RewardsTopFriends
        friends={all.friends}
        total={summary.count.data}
        error={all.isError}
        onRetry={() => void all.refetch()}
      />

      <RewardsMore />

      <RewardsHowRow minClaim={minRewardLimit} />

    </div>
  )
}
