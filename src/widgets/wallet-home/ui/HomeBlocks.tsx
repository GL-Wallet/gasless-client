import type { ReactNode } from 'react'
import { Button, Tappable } from '@telegram-apps/telegram-ui'
import { ChevronRight, Fuel } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { useReferralSummary } from '@/features/referral'
import { feeIsInTrx } from '@/shared/config/features'
import { exchangePath, ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { claimableReward, feePerTransfer, FUEL_FULL, FUEL_LOW, fuelTransfers, useFeeRange } from '../blocks'
import { useUsdPrices } from '../model'

/** One Home block: a radius-20 card with a 40 pt sticker or icon, a title and a line. */
function Block({ icon, title, text, action, children, testId, tone }: { icon: ReactNode, title: ReactNode, text?: ReactNode, action?: ReactNode, children?: ReactNode, testId: string, tone?: 'warn' }) {
  return (
    <section className={cn('hl-card hl-block', tone === 'warn' && 'hl-block--warn')} data-testid={testId}>
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="hl-block-title">{title}</span>
          {text && <span className="hl-row-sub">{text}</span>}
        </span>
        {action}
      </div>
      {children}
    </section>
  )
}

/**
 * Fee fuel (TRX-fee mode), one component in two states:
 * - empty/low (TRX below one transfer while USDT is there): "Add TRX to send USDT",
 *   an empty orange bar and "Swap USDT → TRX", prefilled for about two transfers
 *   (the swap itself needs no TRX). It sits with the notices, under the actions.
 * - low (1 to FUEL_LOW - 1 transfers): "Your TRX covers about N transfers" with an
 *   orange bar and "Top up TRX". It is Home's one contextual card (HomeBlocks)
 *   unless rewards are claimable. With enough TRX there is no card.
 * Fees use the highest relay fee plus bandwidth (conservative).
 */
export function FeeFuel({ placement }: { placement: 'notice' | 'block' }) {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const range = useFeeRange().data
  const trxUsd = useUsdPrices().TRX
  if (!feeIsInTrx() || !range)
    return null
  const n = fuelTransfers(wallet.balances.TRX, range)
  const empty = n < 1
  if (empty !== (placement === 'notice'))
    return null
  // Empty is only a problem when there is USDT to send.
  if (empty && wallet.balances.USDT <= 0)
    return null
  const low = n < FUEL_LOW
  // On Home the OK state says nothing new: the block shows only when fuel runs low.
  if (placement === 'block' && !low)
    return null
  const perTransfer = feePerTransfer(range)
  const fmt = (v: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(Math.ceil(v * 10) / 10)
  // About two transfers' worth of TRX, in USDT, rounded up to a whole dollar (plus 1 for the swap fee).
  const swapUsdt = trxUsd ? String(Math.ceil(2 * perTransfer * trxUsd) + 1) : undefined
  const bar = (
    <span
      className={cn('hl-gauge', low && 'hl-gauge--low')}
      role="meter"
      aria-label={t('home.fuel.gauge', 'TRX for fees')}
      aria-valuemin={0}
      aria-valuemax={FUEL_FULL}
      aria-valuenow={Math.min(n, FUEL_FULL)}
    >
      {!empty && <span className="hl-gauge-fill" style={{ width: `${Math.max(6, Math.min(1, n / FUEL_FULL) * 100)}%` }} />}
    </span>
  )
  return (
    <Block
      testId={empty ? 'home-fuel-empty' : 'home-fuel'}
      tone={low ? 'warn' : undefined}
      icon={(
        <span className={cn('hl-fuel-icon', low && 'hl-fuel-icon--low')}>
          <Fuel className="size-5" aria-hidden />
        </span>
      )}
      title={empty
        ? t('home.fuel.emptyTitle', 'Add TRX to send USDT')
        : t('home.fuel.title', { count: n, defaultValue_one: 'Your TRX covers about {{count}} transfer', defaultValue_other: 'Your TRX covers about {{count}} transfers' })}
      text={empty
        ? t('home.fuel.emptyText', { defaultValue: 'Each transfer costs about {{amount}} TRX', amount: fmt(perTransfer) })
        : low ? t('home.fuel.low', 'Running low: top up to keep sending') : t('home.fuel.text', 'Network fees are paid in TRX')}
    >
      <div className="mt-3 flex items-center gap-3 pl-[52px]">
        {bar}
        <Button
          mode={empty ? 'filled' : 'bezeled'}
          size="s"
          className="!min-h-11 !shrink-0 !rounded-full"
          onClick={() => navigateForward(exchangePath({ from: 'USDT', to: 'TRX', amount: empty ? swapUsdt : undefined }))}
        >
          {empty ? t('home.fuel.swap', 'Swap USDT → TRX') : t('home.fuel.topUp', 'Top up TRX')}
        </Button>
      </div>
    </Block>
  )
}

/** Claimable referral rewards: "8.3 TRX to claim · Claim ›". */
function RewardsMini({ reward }: { reward: number }) {
  const { t, i18n } = useTranslation()
  return (
    <Tappable Component="button" type="button" className="w-full rounded-card text-left outline-none focus-visible:ring-2 focus-visible:ring-ds-accent" onClick={() => navigateForward(ROUTES.REFERRAL)}>
      <Block
        testId="home-rewards"
        icon={<Sticker name={STICKER_FOR.rewardEarned} size={40} loop="once" />}
        title={t('home.rewards.title', { defaultValue: '{{amount}} TRX to claim', amount: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(reward) })}
        text={t('home.rewards.text', 'Your invite rewards')}
        action={(
          <span className="hl-pill-link">
            {t('home.rewards.claim', 'Claim')}
            <ChevronRight aria-hidden className="size-4" />
          </span>
        )}
      />
    </Tappable>
  )
}

/**
 * AT MOST ONE contextual card on Home (owner 2026-12-04, "Home feels overloaded"):
 * (a) claimable rewards, else (b) fee fuel only when it runs low. Empty fuel is
 * not here: it stays in the notice slot under the actions. Quick send lives on
 * the Send recipient step ("Recent").
 */
export function HomeBlocks() {
  const user = useUser()
  const { reward, limit } = useReferralSummary(user?.id)
  const claimable = claimableReward(reward.data, limit.data)
  return (
    <div className="flex flex-col gap-3 empty:hidden" data-testid="home-blocks">
      {claimable !== undefined ? <RewardsMini reward={claimable} /> : <FeeFuel placement="block" />}
    </div>
  )
}
