import type { SendTransfer } from '@/features/wallet-actions/transfer'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { formatAmountInput, parseScanPayload, shortAddress, useRecipients } from '@/features/wallet-actions/transfer'
import { WalletAvatar } from '@/features/wallet-switcher'
import { FLAGS, isFlagOn } from '@/shared/config/flags'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticNotify, scanQrCode } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { InlineStatus } from '@/shared/ui/status'
import { formatUsd } from '@/widgets/wallet-home'
import { Button, Caption, Cell, Section, Subheadline, Tappable, Title } from '@telegram-apps/telegram-ui'
import { AtSign, ChevronRight, CircleCheck, CircleX, Pencil, ScanLine, Ticket } from 'lucide-react'
import { m, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { FeeOptions } from './FeeOptions'
import { amountIssueMessage, recipientIssueMessage } from './issues'
import { AddressText, ContactAvatar } from './RecipientIdentity'
import { SaveContact } from './SaveContact'
import { UsernameLookup } from './UsernameLookup'

function relativeTime(at: number, locale: string, style: 'long' | 'short' = 'long') {
  const days = Math.round((at - Date.now()) / 86_400_000)
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style })
  if (Math.abs(days) >= 1)
    return rtf.format(days, 'day')
  const hours = Math.round((at - Date.now()) / 3_600_000)
  return hours === 0 ? rtf.format(Math.min(-1, Math.round((at - Date.now()) / 60_000)), 'minute') : rtf.format(hours, 'hour')
}

/** Glass on the page background (spec GLASS-AND-LIFE A, `.glass--thin`), with local fallbacks. */
const GLASS_THIN = {
  background: 'var(--g-glass-tint-thin, color-mix(in srgb, var(--tgui--text_color) 8%, transparent))',
  boxShadow: 'var(--g-glass-rim, inset 0 0 0 .5px color-mix(in srgb, var(--tgui--text_color) 14%, transparent))',
  WebkitBackdropFilter: 'blur(12px) saturate(180%)',
  backdropFilter: 'blur(12px) saturate(180%)',
} as const

const rowClass = 'w-full !py-2 text-left [&>div:nth-child(2)]:!py-0'

const header = (title: string) => <Section.Header className="[&_*]:!normal-case">{title}</Section.Header>

/**
 * Step 2, who gets it (one decision per step, Walt / Telegram Wallet): a centred
 * "Send USDT" title with the amount as a chip under it (tap goes back), ONE
 * filled field (Paste inside it, a glass Scan circle next to it), one reserved
 * status line (error, "Valid TRON address", or why Continue waits), then the
 * pickers: recent recipients with their last transfer, the other own wallets,
 * contacts, and the other ways to send (@username, check). With no recents an
 * empty state with a sticker says what to do. A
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
  const wallet = useWallet()
  const wallets = useWalletStore(st => st.addresses)
  const otherWallets = wallets.length >= 2 ? wallets.filter(w => w.address !== wallet.address) : []
  const toUsername = social && FLAGS.sendToUsername
  const byCheck = FLAGS.checks && !isExternalWallet(wallet)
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
      {/* Centred title, and what is being sent as a chip (tap goes back to the amount). */}
      <header className="flex flex-col items-center gap-2 px-4 pt-1 text-center">
        <Title level="3" weight="2" Component="h1" className="text-ds-text">
          {t('send.titleToken', { defaultValue: 'Send {{token}}', token: s.token })}
        </Title>
        <Tappable
          Component="button"
          type="button"
          onClick={onEditAmount}
          aria-label={t('send.editAmount', 'Change amount')}
          className="flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1"
          style={{ background: 'var(--tgui--section_bg_color)' }}
        >
          <Subheadline level="1" weight="2" className="tabular text-ds-text">
            {`${formatAmountInput(s.amountText, lng)} ${s.token}`}
          </Subheadline>
          {usd && <Subheadline level="1" className="tabular text-ds-text-secondary">{`≈ ${usd}`}</Subheadline>}
          <Pencil className="size-3.5 text-ds-link" strokeWidth={2.4} aria-hidden />
        </Tappable>
      </header>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <m.div
            key={shakeTick}
            animate={shakeTick && !reduced ? { x: [0, -4, 4, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            // ONE field: filled on the section colour, no card around it, no border; red 1 pt when wrong.
            className={cn(
              'flex min-h-12 min-w-0 flex-1 items-center gap-1 pl-4 pr-1.5 ring-inset transition-shadow duration-150',
              issueMessage ? 'ring-1 ring-ds-danger' : 'ring-0',
            )}
            style={{ background: 'var(--tgui--section_bg_color)', borderRadius: 'var(--g-radius-tile, 14px)' }}
          >
            {/* kit-exception: the one filled pill field (Walt); TGUI Input is a boxed field inside a card. */}
            <input
              data-testid="send-to-input"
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
              className="send-to-field tabular h-12 min-w-0 flex-1 bg-transparent text-ds-text caret-[var(--tgui--button_color)] outline-none"
              onChange={e => s.setRecipient(e.target.value.replace(/\s/g, ''))}
              onBlur={(e) => {
                setTouched(true)
                // Show the start of a long address after editing, not its scrolled tail.
                e.currentTarget.scrollLeft = 0
              }}
            />
            {input
              ? (
                  <Tappable
                    Component="button"
                    type="button"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full"
                    aria-label={t('send.clear', 'Clear')}
                    onClick={() => {
                      s.setRecipient('')
                      setTouched(false)
                    }}
                  >
                    <CircleX className="size-5 text-ds-text-tertiary" aria-hidden />
                  </Tappable>
                )
              : (
                  // A small tinted pill inside the field.
                  <Tappable
                    Component="button"
                    type="button"
                    onClick={paste}
                    className="flex h-8 shrink-0 items-center rounded-full px-3 text-ds-link"
                    style={{ background: 'color-mix(in srgb, var(--tgui--link_color) 14%, transparent)' }}
                  >
                    <Subheadline level="1" weight="2" className="text-ds-link">{t('send.paste', 'Paste')}</Subheadline>
                  </Tappable>
                )}
          </m.div>
          {/* Scan: a 44 pt glass circle next to the field, never a bare glyph. */}
          <Tappable
            Component="button"
            type="button"
            onClick={scan}
            aria-label={t('send.scan.label', 'Scan QR code')}
            className="flex size-11 shrink-0 items-center justify-center rounded-full"
            style={GLASS_THIN}
          >
            <ScanLine className="size-[22px] text-ds-link" strokeWidth={2} aria-hidden />
          </Tappable>
        </div>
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
            const when = relativeTime(r.lastUsedAt, lng, 'short')
            return (
              <Cell
                key={r.address}
                Component="button"
                type="button"
                // 58 pt rows (Walt lists): 8 pt + 22/20 pt lines + 8 pt.
                className={rowClass}
                before={<ContactAvatar address={r.address} label={name} />}
                subtitle={(
                  <span className="tabular text-ds-text-secondary">
                    {r.lastAmount
                      ? t('send.sentAgo', { defaultValue: 'Sent {{amount}} {{token}} · {{when}}', amount: formatAmountInput(String(r.lastAmount), lng), token: 'USDT', when })
                      : name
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

      {/* No recents yet: say what to do instead of leaving half the screen empty. */}
      {showPickers && recent.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-6 pt-2 text-center" data-testid="send-to-empty">
          <Sticker name={STICKER_FOR.sendRecipientEmpty} size={64} />
          <Subheadline level="2" className="text-ds-text-secondary">
            {t('send.emptyHint', 'Paste an address or scan a QR')}
          </Subheadline>
        </div>
      )}

      {showPickers && otherWallets.length > 0 && (
        <Section header={header(t('send.myWallets', 'My wallets'))}>
          {otherWallets.map(w => (
            <Cell
              key={w.address}
              Component="button"
              type="button"
              className={rowClass}
              before={<WalletAvatar wallet={w} />}
              subtitle={<span className="tabular text-ds-text-secondary">{shortAddress(w.address)}</span>}
              onClick={() => {
                hapticImpact('light')
                pick(w.address, { label: w.name })
              }}
            >
              {w.name}
            </Cell>
          ))}
        </Section>
      )}

      {showPickers && social && contacts.length > 0 && (
        <Section header={header(t('send.contacts', 'Contacts'))}>
          {contacts.map(c => (
            <Cell
              key={c.address}
              Component="button"
              type="button"
              className={rowClass}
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

      {showPickers && (toUsername || byCheck) && (
        <Section header={header(t('send.otherWays', 'Other ways to send'))}>
          {[
            toUsername && (
              <Cell
                key="username"
                Component="button"
                type="button"
                className={rowClass}
                before={<WayIcon tone="var(--tgui--link_color)"><AtSign /></WayIcon>}
                subtitle={<span className="text-ds-text-secondary">{t('send.toTelegramUserHint', 'By @username, no address needed')}</span>}
                after={<ChevronRight className="size-4 text-ds-text-tertiary" aria-hidden />}
                onClick={() => navigateForward(ROUTES.FIND_BY_USERNAME)}
              >
                {t('send.toTelegramUser', 'Send to a Telegram user')}
              </Cell>
            ),
            byCheck && (
              <Cell
                key="check"
                Component="button"
                type="button"
                className={rowClass}
                before={<WayIcon tone="#AF52DE"><Ticket /></WayIcon>}
                subtitle={<span className="text-ds-text-secondary">{t('send.byCheckHint', 'A link that anyone can claim')}</span>}
                after={<ChevronRight className="size-4 text-ds-text-tertiary" aria-hidden />}
                onClick={() => navigateForward(ROUTES.CHECKS_NEW)}
              >
                {t('send.byCheck', 'Send by check')}
              </Cell>
            ),
          ].filter(Boolean)}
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

/** A 40 pt round tinted icon for the "Other ways to send" rows. */
function WayIcon({ tone, children }: { tone: string, children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-full [&>svg]:size-5"
      style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, color: tone }}
    >
      {children}
    </span>
  )
}
