import type { TransactionItem } from '@/entities/transaction'
import type { ReactNode } from 'react'
import { fetchTransactionStatus, formatDate, getTransactionLink, getTronscanLink } from '@/entities/transaction'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, openExternalLink, shareURL } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { truncateString } from '@/shared/utils/truncateString'
import { useQuery } from '@tanstack/react-query'
import { ButtonCell, Caption, Cell, LargeTitle, Section, Skeleton, Subheadline, Text, Timeline } from '@telegram-apps/telegram-ui'
import { Check, Copy, ExternalLink, Share } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const DATE_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }

function CopyCell({ label, value, display }: { label: string, value: string, display?: string }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <Cell
      Component="button"
      type="button"
      className="w-full text-left"
      subhead={label}
      after={isCopied ? <Check className="size-5 text-ds-success" aria-hidden /> : <Copy className="size-5 text-ds-text-secondary" aria-hidden />}
      aria-label={`${label}: ${value}. ${t('shared.copyToClipbard', 'Copy')}`}
      onClick={() => {
        copy(value, 2000)
        hapticNotify('success')
      }}
    >
      <span className="tabular">{display ?? value}</span>
    </Cell>
  )
}

/**
 * Activity transaction detail (spec 014, Walt result pattern): who and how
 * much as the hero, a TGUI Timeline for where the transfer is on chain
 * (sent to the network, then confirmed or failed), the details as a Section
 * (network, addresses and hash, tap to copy), then Tronscan and Share.
 * Status is read from the chain; while unknown the timeline item says so.
 */
export function TransactionDetail({ tx, sent, title, avatar }: { tx: TransactionItem, sent: boolean, title: string, avatar: ReactNode }) {
  const { t, i18n } = useTranslation()
  const status = useQuery({
    queryKey: ['tx-status', tx.txid],
    queryFn: ({ signal }) => fetchTransactionStatus(tx.txid, signal),
    staleTime: 30_000,
    retry: 1,
  })
  const amount = `${sent ? '−' : '+'}${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(tx.amount)} ${tx.token}`
  const when = formatDate(new Date(tx.timestamp), DATE_TIME, i18n.language)

  const confirmed = status.data === 'confirmed'
  const failed = status.data === 'failed'
  const finalHeader = confirmed
    ? t('activity.detail.confirmed', 'Confirmed on TRON')
    : failed
      ? t('activity.detail.failed', 'Failed on TRON')
      : status.isError
        ? t('activity.detail.unknown', 'Status unavailable')
        : t('activity.detail.waiting', 'Waiting for confirmation')
  const finalText = confirmed
    ? t('activity.detail.confirmedText', 'Final. It can\'t be reversed.')
    : failed
      ? t('activity.detail.failedText', 'The network rejected it. Funds stayed in the wallet, except the fee.')
      : status.isError
        ? t('activity.detail.unknownText', 'Open the explorer to check it.')
        : t('activity.detail.waitingText', 'Usually under a minute.')

  return (
    <div className="flex flex-col gap-5 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&_section]:!m-0">
      <div className="flex flex-col items-center gap-1 pt-1 text-center">
        <div className="mb-2 [&>*]:!size-16">{avatar}</div>
        <Subheadline level="1" className="text-ds-text-secondary">
          {sent ? t('activity.detail.sentTo', { defaultValue: 'Sent to {{name}}', name: title }) : t('activity.detail.from', { defaultValue: 'Received from {{name}}', name: title })}
        </Subheadline>
        <LargeTitle weight="1" className={cn('tabular text-ds-text', !sent && 'text-ds-success')}>{amount}</LargeTitle>
        <Caption level="1" className="tabular text-ds-text-secondary">{when}</Caption>
      </div>

      <Section header={<Section.Header className="[&_*]:!normal-case">{t('transaction.status', 'Status')}</Section.Header>}>
        <div className={cn('[&>*]:!gap-5 [&>*]:!px-5 [&>*]:!py-4', failed && '[&_li:last-child_h6]:!text-ds-danger')}>
          {status.isLoading
            ? (
                <Skeleton visible className="m-4 overflow-hidden rounded-md">
                  <Text>{t('activity.detail.waiting', 'Waiting for confirmation')}</Text>
                </Skeleton>
              )
            : (
                <Timeline active={confirmed || failed ? 1 : 0}>
                  <Timeline.Item header={t('activity.detail.broadcast', 'Sent to the network')}>{when}</Timeline.Item>
                  <Timeline.Item header={finalHeader}>{finalText}</Timeline.Item>
                </Timeline>
              )}
        </div>
      </Section>

      <Section header={<Section.Header className="[&_*]:!normal-case">{t('activity.detail.details', 'Details')}</Section.Header>}>
        <Cell subhead={t('activity.detail.network', 'Network')}>{t('activity.detail.networkValue', { defaultValue: 'TRON ({{standard}})', standard: tx.token === 'TRX' ? 'TRX' : 'TRC-20' })}</Cell>
        <CopyCell label={sent ? t('transaction.receiver', 'Receiver') : t('transaction.sender', 'Sender')} value={sent ? tx.to : tx.from} display={truncateString(sent ? tx.to : tx.from, 10)} />
        <CopyCell label={t('activity.detail.hash', 'Transaction hash')} value={tx.txid} display={truncateString(tx.txid, 10)} />
      </Section>

      <Section>
        <ButtonCell before={<ExternalLink className="size-5" aria-hidden />} onClick={() => openExternalLink(getTronscanLink(tx.txid))}>
          {t('transaction.viewInExplorer', 'View in explorer')}
        </ButtonCell>
        <ButtonCell before={<Share className="size-5" aria-hidden />} onClick={() => shareURL(getTransactionLink(tx.txid))}>
          {t('transaction.link', 'Share')}
        </ButtonCell>
      </Section>
    </div>
  )
}
