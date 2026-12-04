import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { formatAmountInput, parseScanPayload, shortAddress, useRecipients } from '@/features/wallet-actions/transfer'
import { isFlagOn } from '@/shared/config/flags'
import { hapticImpact, hapticNotify, scanQrCode } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Cell, IconButton, IconContainer, Input, Section, Subheadline, Tappable, Title } from '@telegram-apps/telegram-ui'
import { ChevronRight, CircleX, ClipboardPaste, ScanLine } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { FeeOptions } from './FeeOptions'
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
 * Step 2, who gets it (one decision per step, Walt): a "Send to" title with the
 * amount under it (tap goes back), the address field with a Paste pill, then
 * Paste and Scan rows and recent recipients. A chosen address shows as
 * "TSeJ…NQZK" with its history; the full 34 characters are one tap away. The
 * fee and total wait for the review sheet. Errors show once the field is
 * complete or left: a red stroke on the field and one plain sentence.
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
  const [showFull, setShowFull] = useState(false)
  const known = recent.find(r => r.address === s.address)
  const name = s.draft.label || (s.draft.username ? `@${s.draft.username}` : undefined)

  return (
    <div className="flex flex-1 flex-col gap-6 pb-4 [&>section]:!m-0">
      {/* A real header: the step's title, and what is being sent (tap to change it). */}
      <header className="flex flex-col items-start gap-0.5 px-4 pt-2">
        <Title level="1" weight="1" Component="h1" className="text-ds-text">{t('send.sendTo', 'Send to')}</Title>
        <Tappable
          Component="button"
          type="button"
          onClick={onEditAmount}
          aria-label={t('send.editAmount', 'Change amount')}
          className="-mx-1 flex min-h-8 items-center gap-0.5 rounded-lg px-1"
        >
          <Subheadline level="2" className="tabular text-ds-text-secondary">
            {`${formatAmountInput(s.amountText, lng)} ${s.token}${usd ? ` · ≈ ${usd}` : ''}`}
          </Subheadline>
          <ChevronRight className="size-4 text-ds-text-tertiary" strokeWidth={2.2} aria-hidden />
        </Tappable>
      </header>

      <div className="flex flex-col gap-2">
        <Section>
          <Input
            placeholder={social ? t('send.toPlaceholderSocial', 'Address or @username') : t('send.toPlaceholder', 'TRON address')}
            value={input}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-label={t('send.to', 'To')}
            aria-invalid={!!issueMessage}
            aria-describedby={issueMessage ? 'send-to-error' : undefined}
            // 44 pt field on the section surface; a red 1 pt stroke when the address is wrong.
            className={cn(
              'tabular !min-h-11 !rounded-[12px] !bg-transparent !py-0 !pl-4 !pr-1.5 ring-inset transition-shadow duration-150',
              issueMessage ? 'ring-1 ring-ds-danger' : 'ring-0',
            )}
            onChange={e => s.setRecipient(e.target.value.replace(/\s/g, ''))}
            onBlur={(e) => {
              setTouched(true)
              // Show the start of a long address after editing, not its scrolled tail.
              e.currentTarget.scrollLeft = 0
            }}
            after={input
              ? (
                  <IconButton
                    mode="plain"
                    size="s"
                    className="!size-11"
                    aria-label={t('send.clear', 'Clear')}
                    onClick={() => {
                      s.setRecipient('')
                      setTouched(false)
                      setShowFull(false)
                    }}
                  >
                    <CircleX className="size-5 text-ds-text-tertiary" aria-hidden />
                  </IconButton>
                )
              : (
                  // A named Paste pill: the clipboard icon alone was cryptic.
                  <Button mode="bezeled" size="s" className="!min-h-8 !rounded-full !px-3" onClick={paste}>
                    {t('send.paste', 'Paste')}
                  </Button>
                )}
          />
        </Section>
        {issueMessage
          ? <Subheadline id="send-to-error" role="alert" level="2" className="px-4 text-ds-danger">{issueMessage.text}</Subheadline>
          : reason && <Subheadline aria-live="polite" level="2" className="px-4 text-ds-text-secondary">{reason}</Subheadline>}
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
              Component="button"
              type="button"
              className="w-full text-left"
              multiline={showFull}
              aria-expanded={showFull}
              onClick={() => setShowFull(v => !v)}
              before={<ContactAvatar address={s.address} label={name} />}
              subtitle={showFull
                ? <AddressText address={s.address} />
                : (
                    <span className="text-ds-text-secondary">
                      {known
                        ? t('send.identity.sentBeforeWhen', { defaultValue: 'You sent here before · last {{when}}', when: relativeTime(known.lastUsedAt, lng) })
                        : t('send.identity.newRecipient', 'New recipient')}
                    </span>
                  )}
            >
              <span className="tabular">{name ? `${name} · ${shortAddress(s.address)}` : shortAddress(s.address)}</span>
            </Cell>,
            s.isNewRecipient && (
              <Cell key="new" multiline>
                <Subheadline level="2" className="text-ds-text-secondary">{t('send.newAddress', 'This address is new on TRON. 1 TRX of the fee activates it.')}</Subheadline>
              </Cell>
            ),
            social && <SaveContact key="save" address={s.address} onSaved={label => s.setRecipient(s.address, { label, username: s.draft.username })} />,
          ].filter(Boolean)}
        </Section>
      )}

      {/* Other ways to fill the field, as 44 pt rows with icons (Walt method rows). */}
      {showPickers && (
        <Section>
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<IconContainer><ClipboardPaste className="size-5 text-ds-link" strokeWidth={1.9} aria-hidden /></IconContainer>}
            onClick={paste}
          >
            {t('send.pasteAddress', 'Paste from clipboard')}
          </Cell>
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<IconContainer><ScanLine className="size-5 text-ds-link" strokeWidth={1.9} aria-hidden /></IconContainer>}
            onClick={scan}
          >
            {t('send.scan.label', 'Scan QR code')}
          </Cell>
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

      {v2Fees && <FeeOptions feeToken="TRX" available={false} />}
    </div>
  )
}
