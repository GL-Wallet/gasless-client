import type { SendTransfer } from '@/features/wallet-actions/transfer'
import { formatAmountInput, parseScanPayload, shortAddress, useRecipients } from '@/features/wallet-actions/transfer'
import { isFlagOn } from '@/shared/config/flags'
import { useReducedMotion } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, scanQrCode } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Caption, Cell, IconButton, Input, Section, Subheadline, Tappable, Title } from '@telegram-apps/telegram-ui'
import { ChevronRight, CircleCheck, CircleX, ScanLine } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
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
 * amount under it (tap goes back), the address field with Paste and Scan inside
 * it, one reserved status line (error, "Valid TRON address", or why Continue
 * waits), then recent recipients as 58 pt rows with address identicons. A
 * chosen address shows all 34 characters on two lines so it can be checked.
 * The fee and total wait for the review sheet. Errors show once the field is
 * complete or left: a 1 pt red stroke, one 13 pt sentence and a short shake.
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
  const known = recent.find(r => r.address === s.address)
  const name = s.draft.label || (s.draft.username ? `@${s.draft.username}` : undefined)
  const history = (
    <span className="text-ds-text-secondary">
      {known
        ? t('send.identity.sentBeforeWhen', { defaultValue: 'You sent here before · last {{when}}', when: relativeTime(known.lastUsedAt, lng) })
        : t('send.identity.newRecipient', 'New recipient')}
    </span>
  )

  // The field shakes once when an error appears (4 pt, 2 cycles), with the error haptic.
  const reduced = useReducedMotion()
  const [shakeTick, setShakeTick] = useState(0)
  const hadError = useRef(false)
  useEffect(() => {
    if (issueMessage && !hadError.current) {
      setShakeTick(n => n + 1)
      hapticNotify('error')
    }
    hadError.current = !!issueMessage
  }, [issueMessage])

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
          className="-mx-1 flex min-h-8 items-center gap-0.5 rounded-tile px-1"
        >
          <Subheadline level="2" className="tabular text-ds-text-secondary">
            {`${formatAmountInput(s.amountText, lng)} ${s.token}${usd ? ` · ≈ ${usd}` : ''}`}
          </Subheadline>
          <ChevronRight className="size-4 text-ds-text-tertiary" strokeWidth={2.2} aria-hidden />
        </Tappable>
      </header>

      <div className="flex flex-col gap-1.5">
        <m.div
          key={shakeTick}
          animate={shakeTick && !reduced ? { x: [0, -4, 4, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
        >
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
              aria-describedby="send-to-status"
              // 44 pt field on the section surface; a red 1 pt stroke when the address is wrong.
              className={cn(
                'tabular !min-h-11 !rounded-tile !bg-transparent !py-0 !pl-4 !pr-1 ring-inset transition-shadow duration-150',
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
                      }}
                    >
                      <CircleX className="size-5 text-ds-text-tertiary" aria-hidden />
                    </IconButton>
                  )
                : (
                    // The only Paste and Scan on the page: a named pill and a scan icon in the field.
                    <span className="flex items-center gap-0.5">
                      <Button mode="bezeled" size="s" className="!min-h-8 !rounded-full !px-3" onClick={paste}>
                        {t('send.paste', 'Paste')}
                      </Button>
                      <IconButton mode="plain" size="s" className="!size-11" aria-label={t('send.scan.label', 'Scan QR code')} onClick={scan}>
                        <ScanLine className="size-6 text-ds-link" strokeWidth={1.9} aria-hidden />
                      </IconButton>
                    </span>
                  )}
            />
          </Section>
        </m.div>
        {/* One reserved 20 pt line: the error, the check, or why Continue waits. Nothing below moves. */}
        <div id="send-to-status" className="flex h-5 items-center gap-1 px-4" role={issueMessage ? 'alert' : undefined} aria-live="polite">
          {issueMessage
            ? <Caption level="1" className="truncate text-ds-danger">{issueMessage.text}</Caption>
            : valid
              ? (
                  <>
                    <CircleCheck className="size-3.5 shrink-0 text-ds-success" strokeWidth={2.4} aria-hidden />
                    <Caption level="1" className="text-ds-success">{t('send.validAddress', 'Valid TRON address')}</Caption>
                  </>
                )
              : reason && <Caption level="1" className="truncate text-ds-text-secondary">{reason}</Caption>}
        </div>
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
            // One line, middle ellipsis (the field above holds all 34 characters).
            <Cell
              key="who"
              multiline
              className="!py-2.5"
              before={<ContactAvatar address={s.address} label={name} />}
              subtitle={name ? <AddressText middle address={s.address} /> : history}
              description={name ? history : undefined}
            >
              {name ?? <AddressText middle address={s.address} />}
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
                // 58 pt rows (Walt lists): 8 pt + 22/20 pt lines + 8 pt.
                className="w-full !py-2 text-left [&>div:nth-child(2)]:!py-0"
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
              className="w-full !py-2 text-left [&>div:nth-child(2)]:!py-0"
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
