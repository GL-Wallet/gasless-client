import type { ReactNode } from 'react'
import { useUser } from '@/entities/user'
import { useWallet } from '@/entities/wallet'
import { useReferralSummary } from '@/features/referral'
import { sendPath, useQuickSend } from '@/features/wallet-actions/transfer'
import { feeIsInTrx } from '@/shared/config/flags'
import { exchangePath, ROUTES } from '@/shared/constants/routes'
import { shortAddress } from '@/shared/lib/contacts'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import NumberFlow from '@number-flow/react'
import { Button, Tappable } from '@telegram-apps/telegram-ui'
import { ChevronRight, Fuel, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { feePerTransfer, FUEL_FULL, FUEL_LOW, fuelTransfers, monthSavingsTrx, useFeeRange } from '../blocks'
import { useExchangeAddress, useRecentActivity, useUsdPrices } from '../model'
import { AddressAvatar } from './shared'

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
 * - OK: "Your TRX covers about N transfers" with an accent bar (orange under 3),
 *   and "Top up TRX". It sits with the Home blocks.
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
  const perTransfer = feePerTransfer(range)
  const low = n < FUEL_LOW
  // On Home the healthy state is noise; the block speaks only when fuel runs low.
  if (placement === 'block' && !low)
    return null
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
          className="!shrink-0 !rounded-full"
          onClick={() => navigateForward(exchangePath({ from: 'USDT', to: 'TRX', amount: empty ? swapUsdt : undefined }))}
        >
          {empty ? t('home.fuel.swap', 'Swap USDT → TRX') : t('home.fuel.topUp', 'Top up TRX')}
        </Button>
      </div>
    </Block>
  )
}

/** Quick send: up to 8 recent recipients, one tap to Send with the address filled in. */
export function QuickSend() {
  const { t } = useTranslation()
  const { recipients, open } = useQuickSend(8)
  if (!recipients.length)
    return null
  return (
    <Block testId="home-quick-send" icon={<Sticker name={STICKER_FOR.sendAmount} size={40} loop="once" />} title={t('home.quick.title', 'Quick send')} text={t('home.quick.text', 'Send again in two taps')}>
      <div className="hl-quick -mx-4 mt-3 flex gap-3 overflow-x-auto px-4">
        <Tappable Component="button" type="button" className="hl-quick-item" onClick={() => navigateForward(sendPath())}>
          <span aria-hidden className="hl-quick-new"><Plus className="size-5" /></span>
          <span className="hl-quick-name">{t('home.quick.new', 'New')}</span>
        </Tappable>
        {recipients.map(r => (
          <Tappable
            key={r.address}
            Component="button"
            type="button"
            className="hl-quick-item"
            aria-label={t('home.quick.to', { defaultValue: 'Send to {{name}}', name: r.label ?? r.username ?? shortAddress(r.address) })}
            onClick={() => {
              hapticImpact('light')
              open(r)
            }}
          >
            <AddressAvatar address={r.address} size={48} />
            <span className="hl-quick-name">{r.label ?? (r.username ? `@${r.username}` : `…${r.address.slice(-4)}`)}</span>
          </Tappable>
        ))}
      </div>
    </Block>
  )
}

/**
 * "You saved $X on fees this month": USDT transfers sent this month × (average plain
 * network fee − average Gasless fee) from /fees/range, in dollars at the TRX price.
 */
export function SavedThisMonth() {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const range = useFeeRange().data
  const recent = useRecentActivity(wallet.address, 30)
  const exchangeAddress = useExchangeAddress()
  const trxUsd = useUsdPrices().TRX
  if (!range || !recent.items || trxUsd === undefined)
    return null
  const saved = monthSavingsTrx(recent.items, wallet.address, range, new Date(), exchangeAddress)
  if (!saved || saved.transfers === 0 || saved.trx <= 0)
    return null
  return (
    <Block
      testId="home-saved"
      icon={<Sticker name={STICKER_FOR.depositReceived} size={40} loop="once" />}
      title={(
        <>
          {t('home.saved.prefix', 'You saved ')}
          <HiddenAmount>
            <NumberFlow value={saved.trx * trxUsd} locales={i18n.language} format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 2 }} respectMotionPreference className="hl-saved" />
          </HiddenAmount>
          {t('home.saved.suffix', ' on fees this month')}
        </>
      )}
      text={t('home.saved.text', { count: saved.transfers, defaultValue_one: 'vs the standard network fee, {{count}} transfer', defaultValue_other: 'vs the standard network fee, {{count}} transfers' })}
    />
  )
}

/** Claimable referral rewards: "8.3 TRX to claim · Claim ›". */
export function RewardsMini() {
  const { t, i18n } = useTranslation()
  const user = useUser()
  const summary = useReferralSummary(user?.id)
  const reward = summary.reward.data
  const min = summary.limit.data
  // Only when the user can actually claim: the server's minimum (GET /referral/limit).
  if (!reward || reward <= 0 || min === undefined || reward < min)
    return null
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
 * The Home blocks, each rendered only when it has something to say, and at most ONE at a time
 * (owner, 2026-12-04: Home felt overloaded). Priority is the child order; `.hl-one` hides the rest.
 */
export function HomeBlocks() {
  return (
    <div className="hl-one flex flex-col gap-3 empty:hidden" data-testid="home-blocks">
      <RewardsMini />
      <FeeFuel placement="block" />
      <QuickSend />
      <SavedThisMonth />
    </div>
  )
}
