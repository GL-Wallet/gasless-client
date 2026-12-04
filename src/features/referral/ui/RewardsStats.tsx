import type { ReactNode } from 'react'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { ErrorState } from '@/shared/ui/error-state'
import { ActionPill, InsetSection, SettingsIcon } from '@/shared/ui/walt'
import { formatToken } from '@/widgets/wallet-home'
import { Caption, Cell, Skeleton, Text } from '@telegram-apps/telegram-ui'
import { TrendingUp, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function Value({ value, loading }: { value: ReactNode, loading: boolean }) {
  const { t } = useTranslation()
  if (loading)
    return <Skeleton visible><Text className="tabular">0000 TRX</Text></Skeleton>
  if (value === null || value === undefined)
    return <Text className="text-ds-text-secondary" aria-label={t('rewards.stats.unavailable', 'Unavailable')}>—</Text>
  return <Text className="tabular text-ds-text-secondary">{value}</Text>
}

interface Props {
  invited: number | undefined
  earned: number | undefined
  earnedPartial: boolean
  /** Unclaimed reward (TRX). */
  toClaim: number | undefined
  minClaim: number | undefined
  loading: { invited: boolean, earned: boolean, toClaim: boolean }
  loadError?: unknown
  onRetryLoad: () => void
  claimError?: unknown
  claiming: boolean
  onClaim: () => void
}

/**
 * Walt claim card (WALT-SYSTEM pattern 1): "Available to claim" (17 hint) over the
 * amount (28 bold), a full-width accent Claim when the payout minimum is reached
 * (disabled with the reason otherwise), then Earned and Invited as cells. The
 * minimum is the section footer.
 */
export function RewardsStats({ invited, earned, earnedPartial, toClaim, minClaim, loading, loadError, onRetryLoad, claimError, claiming, onClaim }: Props) {
  const { t, i18n } = useTranslation()
  const trx = (v: number) => formatToken(v, AVAILABLE_TOKENS.TRX, i18n.language)
  const canClaim = toClaim !== undefined && minClaim !== undefined && minClaim > 0 && toClaim > 0 && toClaim >= minClaim
  const hasMin = minClaim !== undefined && minClaim > 0
  const footer = hasMin
    ? t('rewards.claimHint', { defaultValue: 'You can claim from {{min}}. We send it to this wallet.', min: trx(minClaim!) })
    : undefined

  return (
    <section aria-label={t('rewards.stats.label', 'Your rewards')} className="flex flex-col gap-3 [&_section]:!m-0">
      {loadError
        ? (
            <ErrorPlaceholder
              title={t('referral.state.loadErrorTitle', 'Couldn\'t load your reward')}
              description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
              error={getErrorInfo(loadError)}
              onRetry={onRetryLoad}
            />
          )
        : (
            <InsetSection header={t('rewards.stats.label', 'Your rewards')} footer={footer}>
              <div className="flex flex-col px-4 pb-4 pt-3">
                <Text className="text-ds-text-secondary">{t('rewards.claimAvailable', 'Available to claim')}</Text>
                {loading.toClaim
                  ? <Skeleton visible className="mt-1 w-32 overflow-hidden rounded-icon"><span className="walt-amount walt-amount--claim">0.0 TRX</span></Skeleton>
                  : <span className="walt-amount walt-amount--claim mt-1" aria-live="polite">{toClaim !== undefined ? trx(toClaim) : '—'}</span>}
                <ActionPill
                  className="walt-pill--card mt-4"
                  disabled={!canClaim}
                  loading={claiming}
                  onClick={onClaim}
                >
                  {t('rewards.claimShort', 'Claim')}
                </ActionPill>
                {!canClaim && !loading.toClaim && hasMin && (
                  <Caption level="1" Component="span" className="mt-2 block text-center text-ds-text-secondary">
                    {toClaim
                      ? t('rewards.claimLeft', { defaultValue: '{{left}} more to claim', left: trx(Math.max(0, minClaim! - toClaim)) })
                      : t('rewards.claimNothing', 'Nothing to claim yet')}
                  </Caption>
                )}
              </div>
              <Cell
                before={<SettingsIcon color="orange"><TrendingUp /></SettingsIcon>}
                after={<Value loading={loading.earned} value={earned !== undefined ? `${earnedPartial ? '≥ ' : ''}${trx(earned)}` : null} />}
              >
                {t('rewards.stats.earned', 'Earned')}
              </Cell>
              <Cell
                before={<SettingsIcon color="blue"><Users /></SettingsIcon>}
                after={<Value loading={loading.invited} value={invited !== undefined ? new Intl.NumberFormat(i18n.language).format(invited) : null} />}
              >
                {t('rewards.stats.invited', 'Invited')}
              </Cell>
            </InsetSection>
          )}

      {claimError !== undefined && claimError !== null && (
        <ErrorState
          title={t('referral.state.claimErrorTitle', 'Couldn\'t claim the reward')}
          error={getErrorInfo(claimError)}
        />
      )}
    </section>
  )
}
