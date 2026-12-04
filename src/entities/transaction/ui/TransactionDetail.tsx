import type { TransactionItem } from '@/entities/transaction'
import type { ComponentProps, ReactNode } from 'react'
import { fetchTransactionStatus, formatDate, getTransactionLink, getTronscanLink } from '@/entities/transaction'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, openExternalLink, shareURL } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { truncateString } from '@/shared/utils/truncateString'
import { useQuery } from '@tanstack/react-query'
import { ButtonCell, Caption, Cell, LargeTitle, Section, Skeleton, Subheadline, Text, Timeline } from '@telegram-apps/telegram-ui'
import { Check, Copy, ExternalLink, Share } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const DATE_TIME: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }

/** Walt list row: 44 pt, the label on the left (15 hint), the value right-aligned (15). */
function InfoCell({ label, children, ...rest }: { label: string, children: ReactNode } & Omit<ComponentProps<typeof Cell>, 'children'>) {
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

function CopyCell({ label, value, display }: { label: string, value: string, display?: string }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <InfoCell
      Component="button"
      type="button"
      label={label}
      aria-label={`${label}: ${value}. ${t('shared.copyToClipbard', 'Copy')}`}
      onClick={() => {
        copy(value, 2000)
        hapticNotify('success')
      }}
    >
      {display ?? value}
      {isCopied ? <Check className="size-[18px] text-ds-success" aria-hidden /> : <Copy className="size-[18px] text-ds-text-secondary" aria-hidden />}
    </InfoCell>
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
      {/* Hero: 72 avatar, 12 to the line, the 34 bold amount, the 13 date 4 under it. */}
      <div className="flex flex-col items-center pt-2 text-center">
        {avatar}
        <Subheadline level="1" className="mt-3 text-ds-text-secondary">
          {sent ? t('activity.detail.sentTo', { defaultValue: 'Sent to {{name}}', name: title }) : t('activity.detail.from', { defaultValue: 'Received from {{name}}', name: title })}
        </Subheadline>
        <LargeTitle weight="1" className={cn('walt-amount walt-amount--m', !sent && '!text-ds-success')}>{amount}</LargeTitle>
        <Caption level="1" className="mt-1 tabular text-ds-text-secondary">{when}</Caption>
      </div>

      <Section header={<Section.Header className="[&_*]:!normal-case">{t('transaction.status', 'Status')}</Section.Header>}>
        <div className={cn('walt-timeline [&>*]:!gap-5 [&>*]:!px-4 [&>*]:!py-4', failed && '[&_li:last-child_h6]:!text-ds-danger')}>
          {status.isLoading
            ? (
                <Skeleton visible className="m-4 overflow-hidden rounded-icon">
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
        <InfoCell label={t('activity.detail.network', 'Network')}>{t('activity.detail.networkValue', { defaultValue: 'TRON ({{standard}})', standard: tx.token === 'TRX' ? 'TRX' : 'TRC-20' })}</InfoCell>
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
