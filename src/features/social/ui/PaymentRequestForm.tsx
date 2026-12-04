import type { CreatedPaymentRequest } from '../model/api'
import { useWallet } from '@/entities/wallet'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { getErrorInfo } from '@/shared/lib/api-error'
import { SPRING } from '@/shared/lib/motion'
import { getTelegramUser, hapticNotify, hapticSelection, shareWithFallback, useMainButton } from '@/shared/lib/telegram'
import { ErrorState } from '@/shared/ui/error-state'
import { ActionPill, ActionRound, AmountDisplay, HeroBlock } from '@/shared/ui/walt'
import { useMutation } from '@tanstack/react-query'
import { Button, Caption, Input, Subheadline } from '@telegram-apps/telegram-ui'
import { Check, Copy, QrCode } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { parseAmount } from '../model/amount'
import { socialApi } from '../model/api'
import { shortAddress, toUsdtUnits } from '../model/format'
import { AmountField } from './kit/AmountField'
import { InfoRows } from './kit/InfoRows'
import { PageIntro } from './kit/PageIntro'
import { PersonAvatar } from './kit/PersonAvatar'
import { useSnack } from './kit/Snack'
import './social.css'

const NOTE_MAX = 140
const MIN_AMOUNT = 0.01
const MAX_AMOUNT = 1_000_000

/**
 * Request a specific amount (spec 003 §1, redesign spec 016). Step 1: the
 * amount as the hero and an optional note. Step 2: the request card (amount,
 * note, your address, QR, link) with "Share to chat" as the one primary action.
 */
export function PaymentRequestForm() {
  const [created, setCreated] = useState<CreatedPaymentRequest | null>(null)
  return created
    ? <RequestCard request={created} onNew={() => setCreated(null)} />
    : <RequestAmount onCreated={setCreated} />
}

function RequestAmount({ onCreated }: { onCreated: (r: CreatedPaymentRequest) => void }) {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const parsed = parseAmount(amount)
  const tooBig = parsed > MAX_AMOUNT
  const valid = parsed >= MIN_AMOUNT && !tooBig

  const create = useMutation({
    mutationFn: () => socialApi.createRequest({
      amount: toUsdtUnits(parsed),
      address: wallet.address,
      note: note.trim() || undefined,
    }),
    onSuccess: (request) => {
      hapticNotify('success')
      onCreated(request)
    },
    onError: () => hapticNotify('error'),
  })

  const submit = () => {
    if (valid && !create.isPending)
      create.mutate()
  }

  const isNative = useMainButton({
    text: valid
      ? t('social.request.createAmount', { defaultValue: 'Request {{amount}}', amount: `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(parsed)} USDT` })
      : t('social.request.create', 'Create request'),
    onClick: submit,
    enabled: valid,
    loading: create.isPending,
  })

  return (
    <form
      className="social-ink flex w-full flex-1 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <PageIntro
        className="pt-2"
        illustration="request"
        title={t('social.request.title', 'Request USDT')}
      />
      <AmountField
        testId="request-amount"
        autoFocus
        label={t('social.request.amountLabel', 'Amount to request')}
        value={amount}
        onChange={setAmount}
        error={tooBig ? t('social.request.tooBig', 'Up to 1,000,000 USDT per request') : undefined}
        hint={t('social.request.toWallet', { defaultValue: 'Paid to {{name}}', name: wallet.name })}
        presets={['5', '10', '25', '50'].map(v => ({ label: v, value: v }))}
      />
      <div className="flex flex-col gap-2">
        <div className="social-field">
          <Input
            data-testid="request-note"
            aria-label={t('social.request.noteLabel', 'Note')}
            placeholder={t('social.request.notePlaceholder', 'What is it for? (optional)')}
            value={note}
            maxLength={NOTE_MAX}
            onChange={e => setNote(e.target.value)}
            after={note.length > NOTE_MAX - 30 ? <span className="tabular text-footnote text-ds-text-secondary">{NOTE_MAX - note.length}</span> : undefined}
          />
        </div>
        <Caption level="1" Component="p" className="px-4 text-ds-text-secondary">{t('social.request.noteFooter', 'The payer sees the note. Do not add passwords or private details.')}</Caption>
      </div>
      {create.isError && (
        <ErrorState
          title={t('social.request.createFailed', 'Could not create the request')}
          description={t('social.request.createFailedHint', 'Nothing was shared. Check your connection and try again.')}
          error={getErrorInfo(create.error)}
        />
      )}
      <div className="mt-auto">
        {!isNative && (
          <Button type="submit" mode="filled" size="l" stretched disabled={!valid} loading={create.isPending}>
            {t('social.request.create', 'Create request')}
          </Button>
        )}
      </div>
    </form>
  )
}

function RequestCard({ request, onNew }: { request: CreatedPaymentRequest, onNew: () => void }) {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const me = getTelegramUser()
  const { copy, isCopied } = useCopyToClipboard()
  const { snack, show } = useSnack()
  const [qr, setQr] = useState(false)
  const amountValue = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(request.amount)
  const amount = `${amountValue} USDT`
  const validUntil = new Intl.DateTimeFormat(i18n.language, { month: 'long', day: 'numeric' }).format(new Date(request.expiresAt))
  const link = request.link

  const share = () => {
    if (!link)
      return
    void shareWithFallback({
      preparedMessageId: request.preparedMessageId,
      url: link,
      text: t('social.request.shareText', { defaultValue: 'Please send me {{amount}} with Gasless', amount }),
    })
  }

  const copyAddress = () => {
    void copy(request.address, 2500)
    hapticNotify('success')
    show(t('social.request.addressCopied', 'Address copied'))
  }
  // No link (links are off on the server): the address is the fallback, so it gets the button.
  const isNative = useMainButton(link
    ? { text: t('social.request.share', 'Share to chat'), onClick: share }
    : { text: t('social.request.copyAddress', 'Copy address'), onClick: copyAddress })

  const copyLink = () => {
    if (!link)
      return
    void copy(link, 2500)
    hapticNotify('success')
    show(t('social.request.copied', 'Link copied'), { description: t('social.request.copiedHint', 'Paste it in any chat. It opens Gasless with the amount filled in.') })
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col [&>*]:shrink-0" data-testid="request-created">
      <HeroBlock
        className="!pb-5"
        media={<PersonAvatar address={wallet.address} name={me?.firstName} size={72} />}
        title={me?.firstName
          ? t('social.request.cardFrom', { defaultValue: '{{name}} requests', name: me.firstName })
          : t('social.request.cardTitle', 'Payment request')}
        subtitle={request.note ?? t('social.request.validUntil', { defaultValue: 'Valid until {{date}}', date: validUntil })}
      />
      <m.section
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING.layout}
        aria-label={t('social.request.cardLabel', 'Payment request')}
        className="walt-card flex flex-col items-center px-4 pb-4 pt-5 text-center"
      >
        <AmountDisplay size="s" value={amountValue} unit="USDT" />
        <Subheadline level="1" Component="p" className="tabular mt-1 !text-ds-text-secondary">
          {t('social.request.toAddress', { defaultValue: 'To {{address}} · TRON', address: shortAddress(request.address, 6, 6) })}
        </Subheadline>

        <AnimatePresence initial={false}>
          {qr && link && (
            <m.div
              key="qr"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.12 } }}
              transition={SPRING.layout}
              className="overflow-hidden"
            >
              <div className="social-qr mt-4">
                <QRCode value={link} size={168} aria-label={t('social.request.qrLabel', 'QR code of the payment link')} />
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {link
          ? (
              <div className="mt-4 flex w-full items-center gap-3">
                <ActionPill
                  before={isCopied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
                  onClick={copyLink}
                >
                  {isCopied ? t('social.request.copied', 'Link copied') : t('social.request.copy', 'Copy link')}
                </ActionPill>
                <ActionRound
                  label={qr ? t('social.request.hideQr', 'Hide QR code') : t('social.request.showQr', 'Show QR code')}
                  onClick={() => {
                    hapticSelection()
                    setQr(v => !v)
                  }}
                >
                  <QrCode className="size-6" aria-hidden />
                </ActionRound>
              </div>
            )
          : (
              <Subheadline level="2" Component="p" className="mt-4 text-ds-warning">{t('social.request.noLink', 'Links are not available right now. Share your address instead.')}</Subheadline>
            )}
      </m.section>

      <div className="mt-5">
        <InfoRows
          footer={t('social.request.howItWorks', 'The link opens Gasless with your address and the amount filled in. The payer checks it and pays the network fee in TRX.')}
          rows={[
            { key: 'network', label: t('social.request.network', 'Network'), value: 'Tron (TRC20)' },
            { key: 'to', label: t('social.request.paidTo', 'Paid to'), value: wallet.name },
            { key: 'valid', label: t('social.request.validLabel', 'Valid until'), value: validUntil },
          ]}
        />
      </div>

      <div className="mt-auto flex flex-col gap-2 pt-4">
        {!isNative && link && (
          <Button mode="filled" size="l" stretched onClick={share}>{t('social.request.share', 'Share to chat')}</Button>
        )}
        <Button mode="plain" size="l" stretched onClick={onNew}>{t('social.request.another', 'New request')}</Button>
      </div>
      {snack}
    </div>
  )
}
