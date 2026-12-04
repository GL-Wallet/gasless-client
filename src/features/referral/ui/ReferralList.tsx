/* eslint-disable ts/no-use-before-define */
import type { UserData } from '@/entities/user'
import type { PropsWithClassname } from '@/shared/types/react'
import { getErrorInfo } from '@/shared/lib/api-error'
import { cn } from '@/shared/lib/utils'

import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { FormattedNumber } from '@/shared/ui/formatted-number'
import { Skeleton } from '@/shared/ui/skeleton'
import { UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import InfiniteScroll from 'react-infinite-scroller'

interface ReferralListProps {
  referrals: UserData[]
  isLoading: boolean
  hasMore: boolean
  fetchReferrals: () => void
  /** Error of the last load; shown with a retry. */
  error?: unknown
  onRetry?: () => void
}

export function ReferralList({
  referrals,
  isLoading,
  hasMore,
  fetchReferrals,
  error,
  onRetry,
  className,
}: PropsWithClassname<ReferralListProps>) {
  const { t } = useTranslation()
  const hasError = error !== undefined && error !== null

  if (hasError && referrals.length === 0 && !isLoading) {
    return (
      <ErrorState
        title={t('referral.state.listErrorTitle')}
        description={t('referral.state.loadErrorDescription')}
        error={getErrorInfo(error)}
        actions={onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            {t('referral.state.retry')}
          </Button>
        )}
      />
    )
  }

  if (referrals.length === 0 && !isLoading) {
    return (
      <div className="flex items-center justify-center w-full min-h-14 p-4 text-center text-base primary-gradient border dark:border-neutral-600 border-dashed rounded-lg">
        {t('referral.list.empty')}
      </div>
    )
  }

  return (
    <div className={cn('h-full', className)} style={{ overflowY: 'auto' }}>
      <InfiniteScroll
        className="space-y-2"
        pageStart={0}
        hasMore={hasMore}
        loadMore={fetchReferrals}
        loader={<Loader key={0} />}
        useWindow={false}
      >
        {referrals?.map(user => <ReferralItem key={user.id} user={user} />)}
        {isLoading && <Loader />}
      </InfiniteScroll>
    </div>
  )
}

interface ReferralItemProps {
  user: UserData
}

const ReferralItem: React.FC<ReferralItemProps> = ({ user }) => {
  const {
    userName,
    currentReward,
    currentPartnerReward,
    totalReward,
    totalPartnerReward,
  } = user
  const { t } = useTranslation()

  return (
    <div className="flex items-center justify-between px-4 py-2 border dark:bg-inherit dark:border-neutral-600 rounded-lg">
      <div className="flex items-center space-x-4">
        <div className="w-fit h-fit rounded-full bg-secondary p-2">
          <UserIcon className="size-5" />
        </div>
        <div className="flex flex-col">
          {userName && (
            <span>
              @
              {userName}
            </span>
          )}
          <span className="text-[12px] text-muted-foreground">
            {t('referral.list.item.totalReward')}
            :
            {' '}
            <FormattedNumber
              number={user.isPartner ? totalPartnerReward : totalReward}
            />
          </span>
        </div>
      </div>
      <Badge className="border-neutral-600" variant="outline">
        +
        <FormattedNumber
          number={user.isPartner ? currentPartnerReward : currentReward}
        />
      </Badge>
    </div>
  )
}

const Loader = () => <Skeleton className="w-full h-16 rounded-lg" />
