import type { OnChainReceipt, TransactionItem } from '@/entities/transaction'
import type { ComponentProps, ReactNode } from 'react'
import { formatDate, getTronscanLink, useTransactionReceipt } from '@/entities/transaction'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, openExternalLink } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { InsetSection } from '@/shared/ui/walt'
import NumberFlow from '@number-flow/react'
import { Caption, Cell, Skeleton, Subheadline, Timeline } from '@telegram-apps/telegram-ui'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const DATE_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }

/** A transfer still unconfirmed after this long gets the "check before sending again" wording. */
export const SLOW_PENDING_MS = 10 * 60_000

/**
 * What the detail and the row say about a transaction. `unknown` = the chain
 * could not be asked (never "failed": UNKNOWN is never shown as Failed).
 */
export type TxState = 'pending' | 'confirmed' | 'failed' | 'unknown'

export function txState(receipt: { data?: OnChainReceipt, isError: boolean, isLoading: boolean }): TxState | undefined {
  if (receipt.data)
    return receipt.data.status
  if (receipt.isError)
    return 'unknown'
  return undefined
}

/** The status pill (WALT-SYSTEM 12): pending accent with a pulse, failed red, confirmed green, unknown grey. */
export function TxStatusChip({ state, className, pulse = true }: { state: TxState, className?: string, pulse?: boolean }) {
  const { t } = useTranslation()
  const label = {
    pending: t('transaction.state.pending', 'Pending'),
    confirmed: t('transaction.state.confirmed', 'Confirmed'),
    failed: t('transaction.state.failed', 'Failed'),
    unknown: t('activity.detail.unknownChip', 'Status unknown'),
  }[state]
  return (
    <Caption
      level="1"
      weight="2"
      data-tx-state={state}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-0.5',
        state === 'pending' && 'bg-ds-accent-tint text-ds-accent',
        state === 'confirmed' && 'bg-ds-success-bg text-ds-success',
        state === 'failed' && 'bg-ds-danger-bg text-ds-danger',
        state === 'unknown' && 'bg-ds-fill text-ds-text-secondary',
        className,
      )}
    >
      {state === 'pending' && pulse && <span aria-hidden className="walt-pulse" />}
      {label}
    </Caption>
  )
}

/** Label on the left (15 hint), value on the right (15). */
export function InfoCell({ label, children, ...rest }: { label: string, children: ReactNode } & Omit<ComponentProps<typeof Cell>, 'children'>) {
  return (
    <Cell
      className="w-full !min-h-11 text-left"
      after={<Subheadline level="1" className="tabular flex items-center gap-2 text-ds-text">{children}</Subheadline>}
      {...rest}
    >
      <Subheadline level="1" className="text-ds-text-secondary">{label}</Subheadline>
    </Cell>
  )
}

export function CopyCell({ label, value, display }: { label: string, value: string, display: ReactNode }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <InfoCell
      Component="button"
      type="button"
      label={label}
      aria-label={`${label}: ${value}. ${t('shared.copyToClipbard', 'Copy')}`}
      onClick={() => {
        void copy(value, 2000)
        hapticNotify('success')
      }}
    >
      {display}
      {isCopied
        ? <m.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="flex"><Check className="size-[18px] text-ds-success" aria-hidden /></m.span>
        : <Copy className="size-[18px] text-ds-text-secondary" aria-hidden />}
    </InfoCell>
  )
}

/** The hero amount rolls up from 0 when the sheet opens (M3). */
function RollingAmount({ value, sent, token, className }: { value: number, sent: boolean, token: string, className?: string }) {
  const { i18n } = useTranslation()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value])
  return (
    <span className={cn('walt-amount walt-amount--40 tabular inline-flex items-baseline gap-2', className)}>
      <NumberFlow
        value={shown}
        locales={i18n.language}
        prefix={sent ? '−' : '+'}
        format={{ maximumFractionDigits: 6 }}
        transformTiming={{ duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
      <span className="walt-amount__unit">{token}</span>
    </span>
  )
}

export interface TxDetailProps {
  tx: TransactionItem
  sent: boolean
  isExchange: boolean
  /** Contact name, "Gasless exchange" or the short address. */
  title: string
  /** Known contact name: the address row shows it too. */
  contactName?: string
  avatar: ReactNode
  /** "$25.00", when the price is known. */
  usd?: string
}

/**
 * Transaction detail (WALT-SYSTEM 12), inside the FloatingSheet: the avatar,
 * "Sent to …", the amount rolling in, its dollar value and a status pill; the
 * on-chain Timeline (sent to the network → confirmed / failed / still waiting);
 * the details card (counterparty, network, fee, date, block, hash; tap copies)
 * with a Tronscan link row. The sheet's pills (Send again, Share receipt) are
 * set by TxDetailSheet.
 */
export function TxDetail({ tx, sent, isExchange, title, contactName, avatar, usd }: TxDetailProps) {
  const { t, i18n } = useTranslation()
  // A transfer that never lands stops polling after half an hour (the copy already says: check Tronscan).
  const receipt = useTransactionReceipt(tx.txid, { pollUntil: tx.timestamp + 3 * SLOW_PENDING_MS })
  const state = txState(receipt)
  const when = formatDate(new Date(tx.timestamp), DATE_TIME, i18n.language)
  const slow = Date.now() - tx.timestamp > SLOW_PENDING_MS
  const counterparty = sent ? tx.to : tx.from
  const short = `${counterparty.slice(0, 6)}…${counterparty.slice(-6)}`

  const final = {
    confirmed: [t('activity.detail.confirmed', 'Confirmed on TRON'), t('activity.detail.confirmedText', 'Final. It can\'t be reversed.')],
    failed: [t('activity.detail.failed', 'Failed on TRON'), t('activity.detail.failedText', 'The network rejected it. Funds stayed in the wallet, except the fee.')],
    unknown: [t('activity.detail.unknown', 'Status unavailable'), t('activity.detail.unknownText', 'Open the explorer to check it.')],
    pending: slow
      ? [t('activity.detail.slow', 'Not confirmed yet'), t('activity.detail.slowText', 'It may still go through. Check Tronscan before you send it again.')]
      : [t('activity.detail.waiting', 'Waiting for confirmation'), t('activity.detail.waitingText', 'Usually under a minute.')],
  } as const
  const [finalHeader, finalText] = state ? final[state] : final.pending
  const fee = receipt.data?.feeSun && sent ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(receipt.data.feeSun / 1e6)} TRX` : undefined

  return (
    <div className="flex flex-col gap-5 px-4 pb-4 [&_section]:!m-0">
      <m.div
        className="flex flex-col items-center pt-1 text-center"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {avatar}
        <Subheadline level="1" className="mt-3 text-ds-text-secondary">
          {isExchange
            ? t('activity.detail.exchange', 'Exchange')
            : sent ? t('activity.detail.sentTo', { defaultValue: 'Sent to {{name}}', name: title }) : t('activity.detail.from', { defaultValue: 'Received from {{name}}', name: title })}
        </Subheadline>
        <RollingAmount value={tx.amount} sent={sent} token={tx.token} className={cn('mt-1', !sent && '!text-ds-success', state === 'failed' && 'opacity-60')} />
        <span className="mt-1 flex items-center gap-2">
          {usd && <Subheadline level="1" className="tabular text-ds-text-secondary">{`≈ ${usd}`}</Subheadline>}
          {state ? <TxStatusChip state={state} /> : <Skeleton visible className="h-5 w-20 rounded-pill" />}
        </span>
      </m.div>

      <InsetSection header={t('transaction.status', 'Status')}>
        <div className={cn('walt-timeline [&>*]:!gap-5 [&>*]:!px-4 [&>*]:!py-4', state === 'failed' && '[&_li:last-child_h6]:!text-ds-danger')} data-testid="tx-timeline">
          <Timeline active={state === 'confirmed' || state === 'failed' ? 1 : 0}>
            <Timeline.Item header={t('activity.detail.broadcast', 'Sent to the network')}>{when}</Timeline.Item>
            <Timeline.Item header={finalHeader}>{finalText}</Timeline.Item>
          </Timeline>
        </div>
      </InsetSection>

      <InsetSection header={t('activity.detail.details', 'Details')}>
        <CopyCell
          label={sent ? t('transaction.receiver', 'Receiver') : t('transaction.sender', 'Sender')}
          value={counterparty}
          display={contactName ? `${contactName} · ${counterparty.slice(0, 4)}…${counterparty.slice(-4)}` : short}
        />
        <InfoCell label={t('activity.detail.network', 'Network')}>{t('activity.detail.networkValue', { defaultValue: 'TRON ({{standard}})', standard: tx.token === 'TRX' ? 'TRX' : 'TRC-20' })}</InfoCell>
        {fee && <InfoCell label={t('activity.detail.fee', 'Network fee')}>{fee}</InfoCell>}
        <InfoCell label={t('transaction.date', 'Date')}>{when}</InfoCell>
        {receipt.data?.block && <InfoCell label={t('activity.detail.block', 'Block')}>{`#${new Intl.NumberFormat(i18n.language).format(receipt.data.block)}`}</InfoCell>}
        <CopyCell label={t('activity.detail.hash', 'Transaction hash')} value={tx.txid} display={`${tx.txid.slice(0, 6)}…${tx.txid.slice(-6)}`} />
        <Cell
          Component="button"
          type="button"
          className="w-full !min-h-11 text-left"
          after={<ExternalLink className="size-[18px] text-ds-link" aria-hidden />}
          onClick={() => openExternalLink(getTronscanLink(tx.txid))}
        >
          <Subheadline level="1" className="text-ds-link">{t('activity.detail.tronscan', 'View on Tronscan')}</Subheadline>
        </Cell>
      </InsetSection>
    </div>
  )
}
