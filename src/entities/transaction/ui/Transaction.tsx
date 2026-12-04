import type { Transaction as TransactionType } from '../model/types'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { retryReads } from '@/shared/lib/net/retry'
import { hapticNotify, shareURL } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Skeleton } from '@/shared/ui/skeleton'
import { AmountDisplay } from '@/shared/ui/walt'
import { useQuery } from '@tanstack/react-query'
import { ButtonCell, Cell, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, Copy, ExternalLink, Share } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TransactionDateOptions } from '../constants'
import { fetchTransactionStatus } from '../model/queries'
import { formatDate, getTransactionLink, getTronscanLink, isSentByWallet } from '../model/utils'

function AddressRow({ label, address }: { label: string, address: string }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <Cell
      Component="button"
      type="button"
      className="w-full text-left"
      multiline
      subhead={label}
      after={isCopied ? <Check className="size-5 text-ds-success" aria-hidden /> : <Copy className="size-5 text-ds-text-secondary" aria-hidden />}
      aria-label={`${label}: ${address}. ${t('shared.copyToClipbard', 'Copy')}`}
      onClick={() => {
        copy(address, 2000)
        hapticNotify('success')
      }}
    >
      <Subheadline className="tabular break-all">{address}</Subheadline>
    </Cell>
  )
}

/**
 * Transaction details (opened from a history row): signed amount, on-chain
 * status, date, both addresses (tap to copy), explorer and share.
 */
export function Transaction({ transaction, walletAddress }: { transaction: TransactionType, walletAddress: string }) {
  const { t, i18n } = useTranslation()
  const sent = isSentByWallet(transaction.from, walletAddress)
  const status = useQuery({
    queryKey: ['tx-status', transaction.txid],
    queryFn: ({ signal }) => fetchTransactionStatus(transaction.txid, signal),
    staleTime: 30_000,
    retry: retryReads(1),
  })

  const statusText = status.data === 'confirmed'
    ? t('transaction.state.confirmed', 'Confirmed')
    : status.data === 'failed'
      ? t('transaction.state.failed', 'Failed')
      : status.data === 'pending'
        ? t('transaction.state.pending', 'Pending')
        : status.isError ? t('transaction.state.unavailable', 'Unavailable') : undefined

  return (
    <div className="flex flex-col gap-4 pb-[calc(var(--ds-safe-bottom)+16px)]">
      <div className="flex flex-col items-center px-4 pt-2 text-center">
        <Subheadline className="!text-ds-text-secondary">
          {sent ? t('wallet.history.sent', 'Sent') : t('wallet.history.received', 'Received')}
        </Subheadline>
        <AmountDisplay
          size="s"
          className={cn('mt-1', !sent && '[&_.walt-amount]:!text-ds-success')}
          value={`${sent ? '−' : '+'}${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(transaction.amount)} ${transaction.token}`}
        />
      </div>

      <Section>
        <Cell
          subhead={t('transaction.status', 'Status')}
        >
          {statusText
            ? <span className={cn(status.data === 'failed' && 'text-ds-danger', status.data === 'confirmed' && 'text-ds-success')}>{statusText}</span>
            : <Skeleton className="mt-1 h-5 w-24" />}
        </Cell>
        <Cell subhead={t('transaction.date', 'Date')}>
          {formatDate(new Date(transaction.timestamp), TransactionDateOptions, i18n.language)}
        </Cell>
        <AddressRow label={t('transaction.sender', 'Sender')} address={transaction.from} />
        <AddressRow label={t('transaction.receiver', 'Receiver')} address={transaction.to} />
      </Section>

      <Section>
        <ButtonCell
          Component="a"
          href={getTronscanLink(transaction.txid)}
          target="_blank"
          rel="noreferrer"
          before={<ExternalLink className="size-5" aria-hidden />}
        >
          {t('transaction.viewInExplorer', 'View in explorer')}
        </ButtonCell>
        <ButtonCell
          before={<Share className="size-5" aria-hidden />}
          onClick={() => shareURL(getTransactionLink(transaction.txid))}
        >
          {t('transaction.link', 'Share')}
        </ButtonCell>
      </Section>
    </div>
  )
}
