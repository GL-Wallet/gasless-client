import type { CreatedPaymentRequest } from '../model/api'
import { useWallet } from '@/entities/wallet'
import { canShareMessage, shareWithFallback } from '@/shared/lib/telegram'
import { Button } from '@/shared/ui/button'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { useMutation } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { socialApi } from '../model/api'
import { shortAddress, toUsdtUnits } from '../model/format'

const NOTE_MAX = 140

/** "Request X USDT" (VITE_FF_PAYMENT_REQUESTS). */
export function PaymentRequestForm() {
  const { t } = useTranslation()
  const wallet = useWallet()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [created, setCreated] = useState<CreatedPaymentRequest | null>(null)

  const parsed = Number(amount)
  const valid = Number.isFinite(parsed) && parsed >= 0.01 && parsed <= 1_000_000

  const create = useMutation({
    mutationFn: () => socialApi.createRequest({
      amount: toUsdtUnits(parsed),
      address: wallet.address,
      note: note.trim() || undefined,
    }),
    onSuccess: setCreated,
    onError: () => toast.error(t('social.request.createFailed', 'Could not create the request. Try again.')),
  })

  const share = async (request: CreatedPaymentRequest) => {
    if (!request.link)
      return
    await shareWithFallback({
      preparedMessageId: request.preparedMessageId,
      url: request.link,
      text: t('social.request.shareText', 'Please send me {{amount}} USDT on Gasless (no TRX needed)', { amount: request.amount }),
    })
  }

  if (created) {
    return (
      <div className="flex-1 flex flex-col gap-6" data-testid="request-created">
        <PageHeader
          title={t('social.request.createdTitle', 'Request {{amount}} USDT', { amount: created.amount })}
          description={t('social.request.createdHint', 'Send this to the payer. The link opens Gasless with your address and the amount filled in.')}
        />
        {created.link && (
          <div className="self-center p-3 rounded-md bg-white">
            <QRCode value={created.link} size={168} />
          </div>
        )}
        <div className="rounded-md border p-3 text-sm space-y-1">
          <Row label={t('social.request.to', 'To')} value={shortAddress(created.address, 8, 6)} />
          {created.note && <Row label={t('social.request.note', 'Note')} value={created.note} />}
          <Row
            label={t('social.request.expires', 'Expires')}
            value={new Date(created.expiresAt).toLocaleDateString()}
          />
        </div>
        {created.link && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground break-all">
            <span className="flex-1">{created.link}</span>
            <CopyToClipboard value={created.link} size={4} />
          </div>
        )}
        <div className="mt-auto space-y-2">
          <Button className="w-full gap-2" onClick={() => share(created)} disabled={!created.link}>
            <Send className="size-4" />
            {canShareMessage()
              ? t('social.request.shareToChat', 'Share to a chat')
              : t('social.request.shareLink', 'Share link')}
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => setCreated(null)}>
            {t('social.request.another', 'New request')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="flex-1 flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid)
          create.mutate()
      }}
    >
      <PageHeader
        title={t('social.request.title', 'Request USDT')}
        description={t('social.request.description', 'Create a link that opens Send with your address and amount filled in. The payer needs no TRX.')}
      />
      <label className="space-y-2">
        <span className="text-lg primary-gradient">{t('transfer.amount')}</span>
        <div className="relative">
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            className="h-14 text-lg bg-transparent dark:border-white/40 pr-16"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">USDT</span>
        </div>
      </label>
      <label className="space-y-2">
        <span className="text-sm text-muted-foreground">{t('social.request.noteLabel', 'What is it for? (optional)')}</span>
        <Input
          value={note}
          maxLength={NOTE_MAX}
          placeholder={t('social.request.notePlaceholder', 'e.g. Dinner on Friday')}
          onChange={e => setNote(e.target.value)}
          className="h-12 bg-transparent dark:border-white/40"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        {t('social.request.receiveTo', 'Paid to your wallet {{address}}', { address: shortAddress(wallet.address, 8, 6) })}
      </p>
      <Button type="submit" className="mt-auto w-full" disabled={!valid || create.isPending}>
        {create.isPending
          ? t('social.common.creating', 'Creating…')
          : t('social.request.create', 'Create request')}
      </Button>
    </form>
  )
}

function Row({ label, value }: { label: string, value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right break-words min-w-0">{value}</span>
    </div>
  )
}
