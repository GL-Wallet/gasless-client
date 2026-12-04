import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import {
  ReferralCard,
  ReferralClaimCard,
  ReferralList,
  useFetchReferrals,
  useReferralSummary,
} from '@/features/referral'

import { api } from '@/kernel/api'
import { Badge } from '@/shared/ui/badge'
import { Skeleton } from '@/shared/ui/skeleton'
import { TabBar } from '@/widgets/tab-bar'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

const MemoizedReferralCard = memo(ReferralCard)

export function ReferralPage() {
  const [isClaimLoading, setIsClaimLoading] = useState(false)
  const [claimError, setClaimError] = useState<unknown>(null)

  const { t } = useTranslation()

  const currentPage = useRef<number>(1)
  const limit = useRef<number>(4)

  const {
    referralList,
    hasMoreReferrals,
    isLoading,
    error: listError,
    fetchReferralList,
    fetchNextReferrals,
  } = useFetchReferrals({
    currentPage,
    pageSize: limit,
  })

  const wallet = useWallet()
  const user = useUser()
  const summary = useReferralSummary(user?.id)
  const reward = summary.reward.data
  const minRewardLimit = summary.limit.data

  const memoizedFetchNextReferrals = useCallback(() => {
    fetchNextReferrals()
  }, [fetchNextReferrals])

  const handleClaimReward = useCallback(async () => {
    if (!user || !minRewardLimit || (reward && reward < minRewardLimit))
      return

    try {
      setIsClaimLoading(true)
      setClaimError(null)
      await api.claimReward(user.id, { address: wallet.address })
      await fetchReferralList()
      toast.success(t('referral.state.claimSuccess'))
      await summary.reward.refetch()
    }
    catch (error) {
      setClaimError(error)
    }
    finally {
      setIsClaimLoading(false)
    }
  }, [user, minRewardLimit, reward, wallet.address, fetchReferralList, summary.reward, t])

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
    <div className="flex-1 flex flex-col space-y-12 pt-12">
      <MemoizedReferralCard userId={user?.id} />

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-bold primary-gradient">
            {t('referral.friends')}
          </h3>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>{t('referral.referralsInvited')}</span>
            {summary.count.data !== undefined
              ? (
                  <Badge
                    className="border-none dark:border-neutral-700"
                    variant="outline"
                  >
                    {summary.count.data}
                  </Badge>
                )
              : summary.count.isError
                ? <span>—</span>
                : <Skeleton className="h-5 w-6" />}
          </div>
        </div>

        <ReferralClaimCard
          reward={reward}
          minRewardLimit={minRewardLimit}
          loadError={loadError}
          onRetryLoad={retryLoad}
          claimError={claimError}
          isLoading={isClaimLoading}
          handleClaimReward={handleClaimReward}
        />

        <ReferralList
          className="h-48"
          referrals={referralList}
          isLoading={isLoading}
          hasMore={hasMoreReferrals}
          fetchReferrals={memoizedFetchNextReferrals}
          error={listError}
          onRetry={fetchReferralList}
        />
      </div>
      <TabBar />
    </div>
  )
}
