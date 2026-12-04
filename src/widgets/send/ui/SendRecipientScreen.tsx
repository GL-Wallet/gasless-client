import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { formatAmountInput, parseScanPayload, shortAddress, useRecipients } from '@/features/wallet-actions/transfer'
import { isFlagOn } from '@/shared/config/flags'
import { hapticImpact, hapticNotify, scanQrCode } from '@/shared/lib/telegram'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Cell, IconButton, Input, Navigation, Section } from '@telegram-apps/telegram-ui'
import { ClipboardPaste, ScanLine, X } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { FeeOptions } from './FeeOptions'
import { FeeCell } from './FeeRow'
import { amountIssueMessage, recipientIssueMessage } from './issues'
import { AddressText, ContactAvatar } from './RecipientIdentity'
import { SaveContact } from './SaveContact'
import { UsernameLookup } from './UsernameLookup'

function relativeTime(at: number, locale: string) {
  const days = Math.round((at - Date.now()) / 86_400_000)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  return Math.abs(days) < 1 ? rtf.format(Math.round((at - Date.now()) / 3_600_000), 'hour') : rtf.format(days, 'day')
}

const header = (title: string) => <Section.Header className="[&_*]:!normal-case">{title}</Section.Header>

/**
 * Step 2, who gets it: paste, scan, recent recipients, contacts and @username
 * (flag socialPayments), then the full address to compare, the amount and the
 * exact fee before Continue. Errors show once the field is complete or left.
 */
export function SendRecipientScreen({ s, onEditAmount, reason }: { s: SendTransfer, onEditAmount: () => void, reason?: string }) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const social = isFlagOn('socialPayments')
  const v2Fees = isFlagOn('v2Fees')
  const { recent, contacts, labelOf } = useRecipients()
  const [touched, setTouched] = useState(false)
  const [scanAmount, setScanAmount] = useState<{ amount: string, token?: 'USDT' | 'TRX' }>()

  const input = s.draft.input
  const pick = (address: string, extra: { label?: string, username?: string } = {}) => {
    s.setRecipient(address, { label: extra.label ?? labelOf(address), username: extra.username })
    setTouched(true)
  }

  const applyPayload = (text: string) => {
    const payload = parseScanPayload(text)
    if (payload.kind === 'address') {
      pick(payload.address)
      if (payload.amount && payload.amount !== s.amountText)
        setScanAmount({ amount: payload.amount, token: payload.token })
      return true
    }
    if (payload.kind === 'username' && social) {
      s.setRecipient(`@${payload.username}`)
      return true
    }
    if (payload.kind === 'payLink') {
      toast(t('send.scan.payLink', 'This is a payment request. Open it with Scan on Home.'))
      return false
    }
    // Not something we understand: keep it in the field so the error explains it.
    s.setRecipient(text)
    setTouched(true)
    return false
  }

  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim()
      if (!text)
        return
      hapticImpact('light')
      applyPayload(text)
    }
    catch {
      toast(t('send.pasteBlocked', 'Long-press the field and choose Paste.'))
    }
  }

  const scan = async () => {
    try {
      const text = await scanQrCode(t('send.scan.hint', 'Scan a TRON address'))
      if (text && !applyPayload(text))
        hapticNotify('error')
    }
    catch {
      toast.error(t('send.scan.unavailable', 'The scanner is not available here. Paste the address instead.'))
    }
  }

  const issueMessage = s.recipientIssue && (s.recipientIssue !== 'format' || touched || input.length >= 34)
    ? recipientIssueMessage(s.recipientIssue, t, input)
    : undefined
  const valid = !s.recipientIssue
  const amountIssue = valid && s.amountIssue && s.amountIssue.kind !== 'empty'
    ? amountIssueMessage(s.amountIssue, t, s.setMax)
    : undefined
  const showPickers = !valid && !s.typedUsername
  const usd = s.usdPrice !== undefined && s.amountUnits > 0 ? formatUsd((s.amountUnits / 1e6) * s.usdPrice, lng) : undefined

  return (
    <div className="flex flex-1 flex-col gap-4 pb-4 [&>section]:!m-0">
      {/* TGUI's Android Input paints a full-width bg_color panel; let the page background show. */}
      <div className="flex flex-col gap-1.5 [&>div:first-child]:!bg-transparent [&>div:first-child_label+*]:!bg-[var(--tgui--secondary_bg_color)]">
        <Input
          header={t('send.to', 'To')}
          placeholder={social ? t('send.toPlaceholderSocial', 'Address or @username') : t('send.toPlaceholder', 'TRON address')}
          value={input}
          status={issueMessage ? 'error' : 'default'}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={!!issueMessage}
          aria-describedby={issueMessage ? 'send-to-error' : undefined}
          className="tabular"
          onChange={e => s.setRecipient(e.target.value.replace(/\s/g, ''))}
          onBlur={(e) => {
            setTouched(true)
            // Show the start of a long address after editing, not its scrolled tail.
            e.currentTarget.scrollLeft = 0
          }}
          after={(
            <span className="flex items-center">
              {input
                ? (
                    <IconButton
                      mode="plain"
                      size="l"
                      className="!min-h-11 !min-w-11"
                      aria-label={t('send.clear', 'Clear')}
                      onClick={() => {
                        s.setRecipient('')
                        setTouched(false)
                      }}
                    >
                      <X className="size-5 text-ds-text-secondary" />
                    </IconButton>
                  )
                : (
                    <IconButton mode="plain" size="l" className="!min-h-11 !min-w-11" aria-label={t('send.paste', 'Paste')} onClick={paste}>
                      <ClipboardPaste className="size-5 text-ds-link" />
                    </IconButton>
                  )}
              <IconButton mode="plain" size="l" className="!min-h-11 !min-w-11" aria-label={t('send.scan.label', 'Scan QR code')} onClick={scan}>
                <ScanLine className="size-5 text-ds-link" />
              </IconButton>
            </span>
          )}
        />
        {issueMessage
          ? <p id="send-to-error" role="alert" className="px-4 text-footnote text-ds-danger">{issueMessage.text}</p>
          : reason && <p aria-live="polite" className="px-4 text-footnote text-ds-text-secondary">{reason}</p>}
      </div>

      {s.typedUsername && (
        <UsernameLookup
          username={s.typedUsername}
          onUse={(address, username) => pick(address, { username })}
        />
      )}

      {valid && (
        <Section header={header(t('send.recipient', 'Recipient'))}>
          {[
            <Cell
              key="who"
              multiline
              before={<ContactAvatar address={s.address} label={s.draft.label || (s.draft.username && `@${s.draft.username}`) || undefined} />}
              subtitle={<AddressText address={s.address} />}
            >
              {s.draft.label || (s.draft.username
                ? `@${s.draft.username}`
                : recent.some(r => r.address === s.address)
                  ? t('send.identity.sentBefore', 'You sent here before')
                  : t('send.identity.newRecipient', 'New recipient'))}
            </Cell>,
            s.isNewRecipient && (
              <Cell key="new" multiline>
                <span className="text-subhead text-ds-text-secondary">{t('send.newAddress', 'This address is new on TRON. 1 TRX of the fee activates it.')}</span>
              </Cell>
            ),
            social && <SaveContact key="save" address={s.address} onSaved={label => s.setRecipient(s.address, { label, username: s.draft.username })} />,
          ].filter(Boolean)}
        </Section>
      )}

      {scanAmount && valid && (
        <InlineStatus
          tone="info"
          title={t('send.scan.amountTitle', { defaultValue: 'The QR code asks for {{amount}} {{token}}', amount: formatAmountInput(scanAmount.amount, lng), token: scanAmount.token ?? s.token })}
          action={(
            <Button
              size="s"
              mode="bezeled"
              className="min-h-11"
              onClick={() => {
                if (scanAmount.token && scanAmount.token !== s.token)
                  s.setToken(scanAmount.token)
                s.setAmount(scanAmount.amount)
                setScanAmount(undefined)
              }}
            >
              {t('send.scan.useAmount', 'Use this amount')}
            </Button>
          )}
        />
      )}

      {showPickers && recent.length > 0 && (
        <Section header={header(t('send.recent', 'Recent'))}>
          {recent.slice(0, 5).map((r) => {
            const name = r.label || (r.username ? `@${r.username}` : undefined)
            return (
              <Cell
                key={r.address}
                Component="button"
                type="button"
                className="w-full text-left"
                before={<ContactAvatar address={r.address} label={name} />}
                subtitle={(
                  <span className="tabular text-ds-text-secondary">
                    {name
                      ? t('send.identity.to', { defaultValue: 'to {{address}}', address: shortAddress(r.address) })
                      : t('send.lastSent', { defaultValue: 'Last sent {{when}}', when: relativeTime(r.lastUsedAt, lng) })}
                  </span>
                )}
                onClick={() => {
                  hapticImpact('light')
                  pick(r.address, { label: r.label, username: r.username })
                }}
              >
                <span className="tabular">{name ?? shortAddress(r.address, 6, 6)}</span>
              </Cell>
            )
          })}
        </Section>
      )}

      {showPickers && social && contacts.length > 0 && (
        <Section header={header(t('send.contacts', 'Contacts'))}>
          {contacts.map(c => (
            <Cell
              key={c.address}
              Component="button"
              type="button"
              className="w-full text-left"
              before={<ContactAvatar address={c.address} label={c.label} />}
              subtitle={<span className="tabular text-ds-text-secondary">{t('send.identity.to', { defaultValue: 'to {{address}}', address: shortAddress(c.address) })}</span>}
              onClick={() => {
                hapticImpact('light')
                pick(c.address, { label: c.label, username: c.username })
              }}
            >
              {c.label}
            </Cell>
          ))}
        </Section>
      )}

      {amountIssue && (
        <InlineStatus
          tone="danger"
          title={amountIssue.text}
          action={amountIssue.fix && (
            <Button size="s" mode="bezeled" className="min-h-11" onClick={amountIssue.fix.onClick}>
              {amountIssue.fix.label}
            </Button>
          )}
        />
      )}

      <div className="flex flex-col gap-4 [&>section]:!m-0">
        <Section>
          {[
            <Cell
              key="amount"
              Component="button"
              type="button"
              className="w-full text-left"
              onClick={onEditAmount}
              after={(
                <span className="flex items-center gap-1">
                  <span className="tabular flex flex-col items-end text-right">
                    <span className="text-body text-ds-text">{`${formatAmountInput(s.amountText, lng)} ${s.token}`}</span>
                    {usd && <span className="text-subhead text-ds-text-secondary">{`≈ ${usd}`}</span>}
                  </span>
                  <Navigation />
                </span>
              )}
            >
              {t('send.amount', 'Amount')}
            </Cell>,
            <FeeCell key="fee" fee={s.fee} usdPerTrx={s.usdPerTrx} />,
          ]}
        </Section>
        {v2Fees && <FeeOptions feeToken="TRX" available={false} />}
      </div>
    </div>
  )
}
