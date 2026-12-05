import type { CreatedPaymentRequest } from '../model/api'
import { useMutation } from '@tanstack/react-query'
import { Button, Cell, Subheadline, Text, Title } from '@telegram-apps/telegram-ui'
import { Check, Copy, PenLine, QrCode } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useWallet } from '@/entities/wallet'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { getErrorInfo } from '@/shared/lib/api-error'
import { SPRING } from '@/shared/lib/motion'
import { getTelegramUser, hapticNotify, hapticSelection, shareWithFallback, useMainButton, useSecondaryButton } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { ErrorState } from '@/shared/ui/error-state'
import { FloatingSheet } from '@/shared/ui/floating-sheet'
import { TextField } from '@/shared/ui/form'
import { IdentityAvatar } from '@/shared/ui/identity-avatar'
import { ActionRound, AmountDisplay, HeroBlock, InsetSection, SettingsIcon } from '@/shared/ui/walt'
import { amountTextToUnits, unitsToApiAmount, USDT_UNIT } from '../model/amount'
import { socialApi } from '../model/api'
import { shortAddress } from '../model/format'
import { AmountPad } from './kit/AmountPad'
import { Illustration } from './kit/Illustration'
import { InfoRows } from './kit/InfoRows'
import { useSnack } from './kit/Snack'
import './social.css'

const NOTE_MAX = 140
const MIN_UNITS = USDT_UNIT / 100 // 0.01 USDT
const MAX_UNITS = 1_000_000 * USDT_UNIT

/**
 * Request via link (spec 003 §1, redesign spec 016). Step 1: the amount as the
 * hero (optional: left at 0 the payer chooses) and an optional note. Step 2:
 * the request card (amount, note, your address, QR, link) with "Share to chat"
 * as the one primary action, plus Copy link.
 */
export function PaymentRequestForm() {
  const [created, setCreated] = useState<CreatedPaymentRequest | null>(null)
  return created
    ? <RequestCard request={created} onNew={() => setCreated(null)} />
    : <RequestAmount onCreated={setCreated} />
}

function RequestAmount({ onCreated }: { onCreated: (r: CreatedPaymentRequest) => void }) {
  const { t } = useTranslation()
  const wallet = useWallet()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [noteOpen, setNoteOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const units = amountTextToUnits(amount)
  const parsed = unitsToApiAmount(units)
  const tooBig = units > MAX_UNITS
  // Left empty = an open request (the payer chooses the amount); a typed amount is 0.01 to 1,000,000.
  const open = amount.trim() === ''
  const tooSmall = !open && units < MIN_UNITS
  const valid = open || (!tooSmall && !tooBig)

  const create = useMutation({
    mutationFn: () => socialApi.createRequest({
      amount: open ? undefined : parsed,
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
  const openNote = () => {
    hapticSelection()
    setDraft(note)
    setNoteOpen(true)
  }
  const saveNote = () => {
    setNote(draft.trim())
    setNoteOpen(false)
  }

  return (
    <div className="social-ink flex w-full flex-1 flex-col" data-testid="request-form">
      <Title level="2" weight="1" Component="h1" className="pt-2 text-center !text-ds-text">{t('social.request.title', 'Request USDT')}</Title>
      <AmountPad
        testId="request-amount"
        sticker="request"
        label={t('social.request.amountLabel', 'Amount to request')}
        value={amount}
        onChange={setAmount}
        keypadAway={noteOpen}
        error={tooBig ? t('social.request.tooBig', 'Up to 1,000,000 USDT per request') : undefined}
        // Too small is a hint, not an error: "0" is on the way to "0.5" and must not shake.
        hint={open
          ? t('social.request.openHint', 'Optional. Leave it empty and the payer chooses')
          : tooSmall
            ? t('social.request.tooSmall', 'At least 0.01 USDT, or leave it empty')
            : t('social.request.toWallet', { defaultValue: 'Paid to {{name}}', name: wallet.name })}
        presets={['5', '10', '25', '50'].map(v => ({ label: v, value: v }))}
        cta={{
          // One fixed label: the amount is on screen, and a relabel would swallow a quick tap (U6 guard).
          label: t('social.request.createLink', 'Create link'),
          onClick: submit,
          disabled: !valid,
          loading: create.isPending,
          haptic: 'medium',
        }}
      >
        {create.isError && (
          <ErrorState
            className="mb-3"
            title={t('social.request.createFailed', 'Could not create the request')}
            description={t('social.request.createFailedHint', 'Nothing was shared. Check your connection and try again.')}
            error={getErrorInfo(create.error)}
          />
        )}
        <InsetSection>
          <Cell
            Component="button"
            type="button"
            data-testid="request-note"
            className="w-full text-left"
            onClick={openNote}
            before={<SettingsIcon color="orange"><PenLine /></SettingsIcon>}
            after={<Text className="text-ds-link">{note ? t('social.request.noteEdit', 'Edit') : t('social.request.noteAdd', 'Add')}</Text>}
          >
            <span className={cn('block truncate', !note && 'text-ds-text-secondary')}>{note || t('social.request.notePlaceholder', 'What is it for? (optional)')}</span>
          </Cell>
        </InsetSection>
      </AmountPad>
      <FloatingSheet
        open={noteOpen}
        onOpenChange={setNoteOpen}
        title={t('social.request.noteLabel', 'Note')}
        actions={{ primary: { label: t('social.request.noteSave', 'Save note'), onClick: saveNote } }}
      >
        <div className="px-4 pb-2">
          <TextField
            autoFocus
            aria-label={t('social.request.noteLabel', 'Note')}
            placeholder={t('social.request.notePlaceholder', 'What is it for? (optional)')}
            value={draft}
            maxLength={NOTE_MAX}
            counter
            enterKeyHint="done"
            onKeyDown={(e) => {
              if (e.key === 'Enter')
                saveNote()
            }}
            onChange={e => setDraft(e.target.value)}
            helper={t('social.request.noteFooter', 'The payer sees the note. Do not add passwords or private details.')}
          />
        </div>
      </FloatingSheet>
    </div>
  )
}

function RequestCard({ request, onNew }: { request: CreatedPaymentRequest, onNew: () => void }) {
  const { t, i18n } = useTranslation()
  const wallet = useWallet()
  const me = getTelegramUser()
  const { copy, isCopied } = useCopyToClipboard()
  const { snack, show } = useSnack()
  const [qr, setQr] = useState(false)
  // null: an open request, the payer chooses the amount.
  const amountValue = request.amount === null ? null : new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 6 }).format(request.amount)
  const amount = amountValue === null ? null : `${amountValue} USDT`
  const validUntil = new Intl.DateTimeFormat(i18n.language, { month: 'long', day: 'numeric' }).format(new Date(request.expiresAt))
  const link = request.link

  const share = () => {
    if (!link)
      return
    void shareWithFallback({
      preparedMessageId: request.preparedMessageId,
      url: link,
      text: amount
        ? t('social.request.shareText', { defaultValue: 'Please send me {{amount}} with Gasless', amount })
        : t('social.request.shareTextOpen', 'Please send me USDT with Gasless'),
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
    show(t('social.request.copied', 'Link copied'), { description: amount ? t('social.request.copiedHint', 'Paste it in any chat. It opens Gasless with the amount filled in.') : t('social.request.copiedHintOpen', 'Paste it in any chat. It opens Gasless; they choose the amount.') })
  }

  useSecondaryButton({ text: t('social.request.another', 'New request'), onClick: onNew })

  return (
    <div className="social-ink flex w-full flex-1 flex-col [&>*]:shrink-0" data-testid="request-created">
      <HeroBlock
        className="!pb-5"
        media={(
          <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
            <Illustration name="request" size={88} />
          </m.div>
        )}
        title={t('social.request.readyTitle', 'Request ready')}
        subtitle={amount ? t('social.request.readyLead', 'Share the link. It opens Gasless with the amount filled in.') : t('social.request.readyLeadOpen', 'Share the link. It opens Gasless; they choose the amount.')}
      />
      <m.section
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING.layout}
        aria-label={t('social.request.cardLabel', 'Payment request')}
        className="walt-card flex flex-col items-center px-4 pb-4 pt-5 text-center"
      >
        <div className="flex items-center gap-2">
          <IdentityAvatar address={wallet.address} name={me?.firstName} size={40} />
          <Subheadline level="1" Component="p" className="!text-ds-text-secondary">
            {me?.firstName
              ? t('social.request.cardFrom', { defaultValue: '{{name}} requests', name: me.firstName })
              : t('social.request.cardTitle', 'Payment request')}
          </Subheadline>
        </div>
        {amountValue === null
          ? <Title level="2" weight="1" Component="p" className="mt-2 !text-ds-text" data-testid="request-any-amount">{t('social.request.anyAmount', 'Any amount')}</Title>
          : <AmountDisplay size="r" className="mt-2" value={amountValue} unit="USDT" />}
        {request.note && <Subheadline level="1" Component="p" className="mt-1 text-balance !text-ds-text">{request.note}</Subheadline>}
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
                <Button
                  mode="bezeled"
                  size="l"
                  stretched
                  className="walt-pill"
                  before={isCopied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}
                  onClick={copyLink}
                >
                  {isCopied ? t('social.request.copied', 'Link copied') : t('social.request.copy', 'Copy link')}
                </Button>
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

      <div className="mt-6">
        <InfoRows
          footer={amount
            ? t('social.request.howItWorks', 'The link opens Gasless with your address and the amount filled in. The payer checks it and pays the network fee in TRX.')
            : t('social.request.howItWorksOpen', 'The link opens Gasless with your address filled in. The payer chooses the amount and pays the network fee in TRX.')}
          rows={[
            { key: 'network', label: t('social.request.network', 'Network'), value: 'Tron (TRC20)' },
            { key: 'to', label: t('social.request.paidTo', 'Paid to'), value: `${wallet.name} · ${shortAddress(request.address, 4, 4)}` },
            { key: 'valid', label: t('social.request.validLabel', 'Valid until'), value: validUntil },
          ]}
        />
      </div>

      <div className="mt-auto flex flex-col gap-2 pt-4">
        {!isNative && link && (
          <Button mode="filled" size="l" stretched onClick={share}>{t('social.request.share', 'Share to chat')}</Button>
        )}
      </div>
      {snack}
    </div>
  )
}
