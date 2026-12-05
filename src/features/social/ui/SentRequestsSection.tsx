import type { PaymentRequestRow } from '../model/api'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Cell, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SHIPPED } from '@/shared/config/features'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { hapticNotify, hapticSelection, shareWithFallback } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { AmountDisplay, InsetSection } from '@/shared/ui/walt'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { InfoRows } from './kit/InfoRows'
import { useSnack } from './kit/Snack'
import './social.css'

const PAGE = 5

/**
 * Activity: the requests the user SENT (spec 003 §1). An optional section, so it
 * fails quiet: no flag, no rows or a failed fetch and it renders nothing at all.
 * One line per request (amount, note, Active/Expired); a tap opens the card with
 * the address, the validity date and the share/copy actions of the request.
 */
export function SentRequestsSection({ walletAddress }: { walletAddress?: string }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState<PaymentRequestRow | null>(null)
  const enabled = SHIPPED.paymentRequests && !!walletAddress
  const requests = useInfiniteQuery({
    queryKey: ['social-sent-requests', walletAddress],
    queryFn: ({ pageParam }) => socialApi.getMyRequests({ limit: PAGE, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: last => last.nextCursor ?? undefined,
    enabled,
    // A section nobody asked for never nags: one quiet attempt, then silence.
    retry: false,
    staleTime: 30_000,
  })

  const rows = requests.data?.pages.flatMap(page => page.items) ?? []
  // Reserve the section's height while it loads: the Activity list restores its
  // scroll position on mount, and a section that pops in above it would shift every
  // row (review 2026-12-05, minor #11). A failure still renders nothing.
  if (enabled && requests.isLoading && !requests.isError) {
    return (
      <InsetSection header={t('activity.requests.header', 'Payment requests')} data-testid="activity-sent-requests-loading">
        <div aria-busy className="walt-shimmer">
          {[0, 1].map(i => (
            <div key={i} className="flex min-h-[56px] items-center gap-3 px-4">
              <span className="h-3 w-24 rounded-pill bg-black/10 dark:bg-white/10" />
              <span className="ml-auto h-3 w-12 rounded-pill bg-black/10 dark:bg-white/10" />
            </div>
          ))}
        </div>
      </InsetSection>
    )
  }
  if (!enabled || requests.isError || !rows.length)
    return null

  const amountOf = (row: PaymentRequestRow) => row.amount === null
    ? t('social.request.anyAmount', 'Any amount')
    : t('activity.requests.amount', { defaultValue: '{{amount}} USDT', amount: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(row.amount) })

  return (
    <>
      <InsetSection header={t('activity.requests.header', 'Payment requests')} data-testid="activity-sent-requests">
        {rows.map(row => (
          <Cell
            key={row.id}
            Component="button"
            type="button"
            data-testid="sent-request-row"
            className="w-full !min-h-[60px] text-left"
            subtitle={<span className="block truncate">{row.note || t('activity.requests.noNote', 'No note')}</span>}
            after={(
              <span className={cn('shrink-0 text-[13px] font-medium', row.expired ? 'text-ds-text-secondary' : 'text-ds-success')}>
                {row.expired ? t('activity.requests.expired', 'Expired') : t('activity.requests.active', 'Active')}
              </span>
            )}
            onClick={() => {
              hapticSelection()
              setOpen(row)
            }}
          >
            <span className="tabular block truncate">{amountOf(row)}</span>
          </Cell>
        ))}
        {requests.hasNextPage && (
          <button
            type="button"
            data-testid="activity-sent-requests-more"
            disabled={requests.isFetchingNextPage}
            className="flex min-h-11 w-full items-center justify-center px-4 text-ds-link transition-opacity active:opacity-60 disabled:opacity-50"
            onClick={() => {
              hapticSelection()
              void requests.fetchNextPage()
            }}
          >
            {t('activity.requests.more', 'Show older')}
          </button>
        )}
      </InsetSection>
      <SentRequestSheet row={open} onClose={() => setOpen(null)} />
    </>
  )
}

/** The request card: amount, note, your address (tap to copy), validity date, share or copy. */
function SentRequestSheet({ row, onClose }: { row: PaymentRequestRow | null, onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const { copy } = useCopyToClipboard()
  const { snack, show } = useSnack()
  const link = row?.link ?? null
  const amount = row?.amount === null || !row
    ? null
    : new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(row.amount)
  const validUntil = row && new Intl.DateTimeFormat(i18n.language, { month: 'long', day: 'numeric' }).format(new Date(row.expiresAt))

  const share = () => {
    if (!link)
      return
    void shareWithFallback({
      url: link,
      text: amount
        ? t('social.request.shareText', { defaultValue: 'Please send me {{amount}} with Gasless', amount: `${amount} USDT` })
        : t('social.request.shareTextOpen', 'Please send me USDT with Gasless'),
    })
  }

  const copyAddress = () => {
    if (!row)
      return
    void copy(row.address, 2500)
    hapticNotify('success')
    show(t('social.request.addressCopied', 'Address copied'))
  }

  const copyLink = () => {
    if (!link)
      return
    void copy(link, 2500)
    hapticNotify('success')
    show(t('social.request.copied', 'Link copied'), { description: t('activity.requests.copiedHint', 'Paste it in any chat. It opens this request.') })
  }

  return (
    <FloatingSheet
      open={!!row}
      onOpenChange={(next) => {
        if (!next)
          onClose()
      }}
      title={t('activity.requests.sheetTitle', 'Payment request')}
      // No link (links are off on the server): the address is the fallback, so it gets the button.
      actions={link
        ? {
            primary: { label: t('social.request.share', 'Share to chat'), onClick: share, haptic: 'medium' as const },
            secondary: { label: t('social.request.copy', 'Copy link'), onClick: copyLink },
          }
        : {
            primary: { label: t('social.request.copyAddress', 'Copy address'), onClick: copyAddress, haptic: 'medium' as const },
          }}
    >
      {row && (
        <div className="px-4 pb-2 text-center" data-testid="sent-request-sheet">
          {row.amount === null
            ? <Title level="2" weight="1" Component="p" className="!text-ds-text">{t('social.request.anyAmount', 'Any amount')}</Title>
            : <AmountDisplay size="r" value={amount ?? ''} unit="USDT" />}
          <Subheadline level="1" Component="p" className="mt-1 text-balance !text-ds-text">
            {row.note || t('activity.requests.noNote', 'No note')}
          </Subheadline>
          <div className="mt-4 text-left">
            <InfoRows
              rows={[
                {
                  key: 'address',
                  label: t('activity.requests.yourAddress', 'Your address'),
                  value: (
                    <span className="flex items-center gap-1.5">
                      <span className="tabular">{shortAddress(row.address)}</span>
                      <Copy className="size-4 shrink-0 text-ds-link" aria-hidden />
                    </span>
                  ),
                  onClick: copyAddress,
                },
                { key: 'valid', label: t('social.request.validLabel', 'Valid until'), value: validUntil },
                { key: 'status', label: t('activity.requests.status', 'Status'), value: row.expired ? t('activity.requests.expired', 'Expired') : t('activity.requests.active', 'Active') },
              ]}
              footer={!link ? t('social.request.noLink', 'Links are not available right now. Share your address instead.') : undefined}
            />
          </div>
        </div>
      )}
      {snack}
    </FloatingSheet>
  )
}
