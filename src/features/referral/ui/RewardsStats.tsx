import type { ReactNode } from 'react'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { getErrorInfo } from '@/shared/lib/api-error'
import { cn } from '@/shared/lib/utils'
import { ErrorPlaceholder } from '@/shared/ui/error-placeholder'
import { ErrorState } from '@/shared/ui/error-state'
import { IconTile } from '@/shared/ui/icon-tile'
import { formatToken } from '@/widgets/wallet-home'
import { Banner, Button, Caption, Cell, Section, Skeleton, Text } from '@telegram-apps/telegram-ui'
import { Coins, Gift, TrendingUp, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function Value({ value, loading, tone }: { value: ReactNode, loading: boolean, tone?: 'success' }) {
  const { t } = useTranslation()
  if (loading)
    return <Skeleton visible><Text className="tabular">0000 TRX</Text></Skeleton>
  if (value === null || value === undefined)
    return <Text className="text-ds-text-secondary" aria-label={t('rewards.stats.unavailable', 'Unavailable')}>—</Text>
  return <Text weight="2" className={cn('tabular text-ds-text', tone === 'success' && 'text-ds-success')}>{value}</Text>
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
 * The three numbers as Telegram cells (to claim, earned all time, invited),
 * then a TGUI Banner with the Claim action when the payout minimum is reached.
 * Below the minimum the banner gives way to a hint.
 */
export function RewardsStats({ invited, earned, earnedPartial, toClaim, minClaim, loading, loadError, onRetryLoad, claimError, claiming, onClaim }: Props) {
  const { t, i18n } = useTranslation()
  const trx = (v: number) => formatToken(v, AVAILABLE_TOKENS.TRX, i18n.language)
  const canClaim = toClaim !== undefined && minClaim !== undefined && minClaim > 0 && toClaim > 0 && toClaim >= minClaim

  return (
    <section aria-label={t('rewards.stats.label', 'Your rewards')} className="flex flex-col gap-3 [&_section]:!m-0">
      <Section>
        {[
          // When claimable, the amount lives in the claim banner below (said once).
          !canClaim && (
            <Cell
              key="toClaim"
              before={<IconTile tone="green"><Coins /></IconTile>}
              after={<Value loading={loading.toClaim} tone={canClaim ? 'success' : undefined} value={toClaim !== undefined ? trx(toClaim) : null} />}
            >
              {t('rewards.stats.toClaim', 'To claim')}
            </Cell>
          ),
          <Cell
            key="earned"
            before={<IconTile tone="orange"><TrendingUp /></IconTile>}
            after={<Value loading={loading.earned} value={earned !== undefined ? `${earnedPartial ? '≥ ' : ''}${trx(earned)}` : null} />}
          >
            {t('rewards.stats.earned', 'Earned')}
          </Cell>,
          <Cell
            key="invited"
            before={<IconTile tone="blue"><Users /></IconTile>}
            after={<Value loading={loading.invited} value={invited !== undefined ? new Intl.NumberFormat(i18n.language).format(invited) : null} />}
          >
            {t('rewards.stats.invited', 'Invited')}
          </Cell>,
        ].filter(Boolean)}
      </Section>

      {loadError
        ? (
            <ErrorPlaceholder
              title={t('referral.state.loadErrorTitle', 'Couldn\'t load your reward')}
              description={t('referral.state.loadErrorDescription', 'Check your connection and try again.')}
              error={getErrorInfo(loadError)}
              onRetry={onRetryLoad}
            />
          )
        : canClaim
          ? (
              <Banner
                type="section"
                className="!rounded-2xl !bg-tg-section"
                before={<IconTile tone="green"><Gift /></IconTile>}
                header={t('rewards.claimReady', { defaultValue: '{{amount}} ready to claim', amount: trx(toClaim!) })}
                description={t('rewards.claimReadyText', 'We send it to this wallet on the TRON network.')}
              >
                <Button mode="bezeled" size="m" className="!min-h-11" loading={claiming} onClick={onClaim}>
                  {t('rewards.claimShort', 'Claim')}
                </Button>
              </Banner>
            )
          : minClaim !== undefined && minClaim > 0 && (
            <Caption level="1" Component="p" className="px-4 text-ds-text-secondary">
              {t('rewards.claimHint', { defaultValue: 'You can claim from {{min}}. We send it to this wallet.', min: trx(minClaim) })}
            </Caption>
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
