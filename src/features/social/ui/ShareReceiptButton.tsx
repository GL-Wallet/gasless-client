import type { Receipt } from '../model/api'
import { getTronscanLink } from '@/entities/transaction'
import { useWallet } from '@/entities/wallet'
import { FLAGS } from '@/shared/config/flags'
import { SPRING } from '@/shared/lib/motion'
import { hapticImpact, shareURL, shareWithFallback, useMainButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Skeleton } from '@/shared/ui/skeleton'
import { useQuery } from '@tanstack/react-query'
import { Button, Caption, Cell, Modal, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { Clock, ExternalLink, ReceiptText, ShieldCheck, Wallet } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { findSentTransfer } from '../model/sent-transfers'
import { useSocialSheetStore } from '../model/sheet'
import { useChainStatus } from '../model/useChainStatus'
import { Amount } from './kit/Amount'
import { Illustration } from './kit/Illustration'
import { PersonAvatar } from './kit/PersonAvatar'
import { sheetOverlay } from './kit/sheet-overlay'
import './social.css'

/** A fresh transaction may not be indexed yet: one retry after 3 s. */
async function loadReceipt(txid: string): Promise<Receipt> {
  try {
    return await socialApi.createReceipt(txid)
  }
  catch {
    await new Promise(r => setTimeout(r, 3000))
    return socialApi.createReceipt(txid)
  }
}

/**
 * "Share receipt" on a confirmed transfer (VITE_FF_RECEIPTS). Opens a preview
 * of the receipt card in a TGUI Modal (or, with `onOpen`, lets the caller show
 * it in its own sheet). Amount, sender and recipient come from the server,
 * which reads them from the chain, so a receipt cannot show a fake amount. If
 * the server cannot build it, the card says "Not verified yet" and the share
 * is a plain Tronscan link.
 */
export function ShareReceiptButton({ txid, variant = 'bezeled', onOpen }: { txid: string, variant?: 'bezeled' | 'plain', onOpen?: () => void }) {
  const { t } = useTranslation()
  const [open, setOpenState] = useState(false)
  const setSheetOpen = useSocialSheetStore(s => s.setOpen)
  const setOpen = (v: boolean) => {
    setOpenState(v)
    setSheetOpen(v)
  }
  useEffect(() => () => setSheetOpen(false), [setSheetOpen])
  const sent = findSentTransfer(txid)

  if (!FLAGS.receipts || !sent)
    return null

  return (
    <>
      <Button
        mode={variant}
        size={variant === 'plain' ? 'm' : 'l'}
        stretched={variant !== 'plain'}
        className="min-h-11"
        before={<ReceiptText className="size-4" aria-hidden />}
        onClick={() => {
          hapticImpact('light')
          if (onOpen)
            onOpen()
          else
            setOpen(true)
        }}
        data-testid="share-receipt"
      >
        {t('social.receipt.share', 'Share receipt')}
      </Button>
      {!onOpen && (
        <Modal
          overlayComponent={sheetOverlay}
          className="!bg-ds-bg"
          open={open}
          onOpenChange={setOpen}
          header={<ModalHeader visible>{t('social.receipt.title', 'Receipt')}</ModalHeader>}
        >
          {open && <ReceiptSheet txid={txid} />}
        </Modal>
      )}
    </>
  )
}

/** The receipt card plus "Share to chat" on the MainButton. `embedded`: inside another sheet. */
export function ReceiptSheet({ txid, embedded = false, toName }: { txid: string, embedded?: boolean, toName?: string | null }) {
  const { t, i18n } = useTranslation()
  const sent = findSentTransfer(txid)!
  const wallet = useWallet()
  const receipt = useQuery({ queryKey: ['social-receipt', txid], queryFn: () => loadReceipt(txid), retry: false, staleTime: Infinity })
  const verified = !!receipt.data
  const amount = receipt.data?.amount ?? sent.amount
  const to = receipt.data?.to ?? sent.to
  const from = receipt.data?.from
  const fmt = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 })
  const feeFmt = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 })
  const status = useChainStatus(txid)
  const statusLabel = status === 'confirmed'
    ? t('social.receipt.confirmed', 'Confirmed')
    : status === 'failed'
      ? t('social.receipt.failed', 'Failed')
      : t('social.receipt.pending', 'Pending')
  const when = new Intl.DateTimeFormat(i18n.language, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(sent.at))
  const fallbackText = t('social.receipt.fallbackText', { defaultValue: 'Sent {{amount}} {{token}} to {{to}} with Gasless', amount: fmt.format(sent.amount), token: sent.token, to: shortAddress(sent.to) })

  const share = () => {
    // Only a Tronscan link is ever shared, whatever the server returns.
    if (receipt.data && receipt.data.tronscanUrl.startsWith('https://tronscan.org/')) {
      void shareWithFallback({ preparedMessageId: receipt.data.preparedMessageId, url: receipt.data.tronscanUrl, text: fallbackText })
      return
    }
    shareURL(getTronscanLink(txid), fallbackText)
  }

  const isNative = useMainButton({ text: t('social.receipt.shareToChat', 'Share to chat'), onClick: share, loading: receipt.isLoading })

  return (
    <div className={cn('social-ink flex flex-col gap-4', !embedded && 'px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2')} data-testid="receipt-sheet">
      {receipt.isLoading
        ? <Skeleton className="h-[360px] w-full rounded-2xl" />
        : (
            <m.article
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRING.layout}
              data-testid="receipt-card"
              className="relative overflow-hidden rounded-2xl bg-[var(--tgui--bg_color)]"
            >
              <div className="flex flex-col items-center gap-1 px-5 pb-4 pt-5 text-center">
                <Illustration name="receipt" size={64} />
                <Subheadline level="2" Component="p" className="mt-2 text-ds-text-secondary">{t('social.receipt.sent', 'Sent with Gasless')}</Subheadline>
                <Amount>{`${fmt.format(amount)} ${sent.token}`}</Amount>
                <Subheadline level="2" Component="p" className="text-ds-text-secondary">{when}</Subheadline>
              </div>
              {/* Perforation: the card reads as a paper receipt. */}
              <div aria-hidden className="relative h-4">
                <span className="absolute -left-2 top-0 size-4 rounded-full bg-ds-bg" />
                <span className="absolute -right-2 top-0 size-4 rounded-full bg-ds-bg" />
                <span className="absolute inset-x-4 top-1/2 border-t border-dashed border-ds-separator" />
              </div>
              <Section className="[&>div]:!rounded-none [&>div]:!bg-transparent [&>div]:!shadow-none">
                <Cell
                  className="!bg-transparent"
                  before={<PersonAvatar address={to} name={toName} size={40} />}
                  subhead={<span className="text-ds-text-secondary">{t('social.receipt.to', 'To')}</span>}
                  subtitle={toName ? <span className="tabular text-ds-text-secondary">{shortAddress(to, 6, 6)}</span> : undefined}
                >
                  {toName ?? <span className="tabular">{shortAddress(to, 6, 6)}</span>}
                </Cell>
                {from && (
                  <Cell
                    className="!bg-transparent"
                    before={from === wallet.address
                      ? <span className="walt-glyph" aria-hidden><Wallet className="size-5" /></span>
                      : <PersonAvatar address={from} size={40} />}
                    subhead={<span className="text-ds-text-secondary">{t('social.receipt.from', 'From')}</span>}
                    subtitle={from === wallet.address ? <span className="tabular text-ds-text-secondary">{shortAddress(from, 6, 6)}</span> : undefined}
                  >
                    {from === wallet.address ? wallet.name : <span className="tabular">{shortAddress(from, 6, 6)}</span>}
                  </Cell>
                )}
                <Cell className="!bg-transparent" after={<span className="text-ds-text">Tron (TRC20)</span>}>
                  <span className="text-ds-text-secondary">{t('social.receipt.network', 'Network')}</span>
                </Cell>
                {sent.fee !== undefined && (
                  <Cell className="!bg-transparent" after={<span className="tabular text-ds-text">{t('social.receipt.feeValue', { defaultValue: 'about {{fee}} TRX', fee: feeFmt.format(sent.fee) })}</span>}>
                    <span className="text-ds-text-secondary">{t('social.receipt.fee', 'Network fee')}</span>
                  </Cell>
                )}
                <Cell
                  className="!bg-transparent"
                  after={<span className={cn(status === 'confirmed' ? 'text-ds-success' : status === 'failed' ? 'text-ds-danger' : 'text-ds-text-secondary')}>{statusLabel}</span>}
                >
                  <span className="text-ds-text-secondary">{t('social.receipt.status', 'Status')}</span>
                </Cell>
                <Cell
                  className="!bg-transparent"
                  Component="a"
                  href={getTronscanLink(txid)}
                  target="_blank"
                  rel="noreferrer"
                  after={(
                    <span className="flex items-center gap-1 text-ds-link">
                      <span className="tabular">{shortAddress(txid, 6, 6)}</span>
                      <ExternalLink className="size-4" aria-hidden />
                    </span>
                  )}
                >
                  <span className="text-ds-text-secondary">{t('social.receipt.txid', 'Transaction')}</span>
                </Cell>
              </Section>
              <Caption level="1" Component="p" className={cn('flex items-center justify-center gap-1.5 px-4 py-3', verified ? 'bg-ds-success-bg text-ds-text' : 'bg-ds-fill text-ds-text-secondary')}>
                {verified ? <ShieldCheck className="size-4 text-ds-success" aria-hidden /> : <Clock className="size-4" aria-hidden />}
                {verified
                  ? t('social.receipt.verified', 'Amount and addresses checked on the TRON blockchain')
                  : t('social.receipt.unverified', 'Not verified yet. The link opens the transaction on Tronscan.')}
              </Caption>
            </m.article>
          )}
      {!isNative && (
        <Button mode="filled" size="l" stretched disabled={receipt.isLoading} onClick={share}>
          {t('social.receipt.shareToChat', 'Share to chat')}
        </Button>
      )}
    </div>
  )
}
