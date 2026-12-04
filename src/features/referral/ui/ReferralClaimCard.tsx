import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { FormattedNumber } from '@/shared/ui/formatted-number'
import { Skeleton } from '@/shared/ui/skeleton'
import { AlertCircle, HandCoins } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface Props {
  reward: number | undefined
  minRewardLimit: number | undefined
  /** Error while loading the reward or the payout limit. */
  loadError?: unknown
  onRetryLoad: () => void
  /** Error of the last claim attempt. */
  claimError?: unknown
  isLoading: boolean
  handleClaimReward: () => void
}

export function ReferralClaimCard({
  reward,
  minRewardLimit,
  loadError,
  onRetryLoad,
  claimError,
  isLoading,
  handleClaimReward,
}: Props) {
  const { t } = useTranslation()

  if (loadError) {
    return (
      <ErrorState
        title={t('referral.state.loadErrorTitle')}
        description={t('referral.state.loadErrorDescription')}
        error={getErrorInfo(loadError)}
        actions={(
          <Button size="sm" variant="outline" onClick={onRetryLoad}>
            {t('referral.state.retry')}
          </Button>
        )}
      />
    )
  }

  const isZeroReward = reward === 0
  const belowLimit = reward !== undefined && minRewardLimit !== undefined && reward < minRewardLimit

  return (
    <div className="space-y-2">
      <div className="relative flex justify-between items-start gap-2 light-border dark:bg-secondary/60 rounded-md shadow-md p-4">
        <div className="flex flex-col space-y-1 min-w-0">
          <span className="text-sm text-muted-foreground">
            {t('referral.claimCard.title')}
          </span>
          <div className="flex items-center space-x-2">
            <span className="text-lg primary-gradient">
              {AVAILABLE_TOKENS.TRX}
            </span>
            {reward !== undefined
              ? (
                  <span className="text-lg font-medium">
                    {isZeroReward ? reward.toFixed(2) : <FormattedNumber number={reward} />}
                  </span>
                )
              : (
                  <Skeleton className="h-6 w-10 rounded-sm" />
                )}
          </div>
          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <AlertCircle className="size-4 shrink-0" />
            <span>
              {t('referral.claimCard.minPayLimit')}
              :
              {' '}
            </span>
            {minRewardLimit !== undefined
              ? (
                  <span>
                    {minRewardLimit}
                    {' '}
                    {AVAILABLE_TOKENS.TRX}
                  </span>
                )
              : (
                  <Skeleton className="h-3 w-8 rounded-sm" />
                )}
          </div>
        </div>

        <Button
          onClick={handleClaimReward}
          variant="outline"
          className="space-x-2 dark:border-neutral-700"
          isLoading={isLoading}
          disabled={
            isZeroReward
            || reward === undefined
            || !minRewardLimit
            || belowLimit
          }
        >
          <span>{t('referral.claimCard.claim')}</span>
          <HandCoins className="size-4" />
        </Button>
      </div>

      {claimError !== undefined && claimError !== null && (
        <ErrorState
          title={t('referral.state.claimErrorTitle')}
          error={getErrorInfo(claimError)}
        />
      )}
    </div>
  )
}
