import type { SendTransfer } from '@/features/wallet-actions/transfer'
import type { KeypadKey } from '@/shared/ui/keypad'
import NumberFlow from '@number-flow/react'
import { Button, Caption, Cell, Section, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { CirclePlus } from 'lucide-react'
import { animate, AnimatePresence, m, useMotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { applyKey, decimalSeparator, formatAmountInput } from '@/features/wallet-actions/transfer'
import { useStableCallback } from '@/shared/hooks/useStableCallback'
import { DURATION, EASE_IOS, navigateBack, useReducedMotion } from '@/shared/lib/motion'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { AmountChips } from '@/shared/ui/amount-chips'
import { Keypad, KEYPAD_DOCK_STYLE, KEYPAD_SAFE_PADDING, keypadHiddenByDefault } from '@/shared/ui/keypad'
import { formatUsd } from '@/widgets/wallet-home'
import { FeeLine } from './FeeRow'
import { amountIssueMessage } from './issues'
import { RecipientIdentity } from './RecipientIdentity'
import { TokenPicker } from './TokenPicker'

/**
 * Auto-shrink: 56 pt up to 6 characters, then down to 36 pt at 12 (digits plus
 * the ticker at 0.6x), animated with a short spring so the line never wraps.
 */
function heroFontPx(chars: number) {
  return Math.round(Math.max(36, Math.min(56, 56 - (chars - 6) * (20 / 6))))
}

/** A spring that settles in ~200 ms, no overshoot you can see. */
const SHRINK_SPRING = { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 } as const

function formatBalance(value: number, locale: string) {
  // 4 decimals like Home and the asset rows (forensic #8: 22.468916 USDT read as noise).
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value)
}

export interface AmountCta {
  text: string
  onClick: () => void
  enabled: boolean
  /** Spinner inside the CTA while the next step loads (Walt ref-24). */
  loading?: boolean
}

/**
 * Step 1, amount first (Telegram Wallet, ref-08/ref-10). Top to bottom: the
 * amount block centred in the free space (number, conversion, balance with Max,
 * fix link), the asset chip and fee caption, the CTA right above the keypad,
 * and the keypad panel pinned to the bottom edge like the iOS keyboard.
 */
export function SendAmountScreen({ s, onEditRecipient, cta }: { s: SendTransfer, onEditRecipient: () => void, cta?: AmountCta }) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const reduced = useReducedMotion()
  const [shake, setShake] = useState(0)
  // The keypad slides away before the asset sheet comes up (Walt: 150 ms), and back after.
  const [keypadAway, setKeypadAway] = useState(false)
  // Telegram Desktop/macOS/Web: no on-screen pad, the physical keyboard types.
  const padHidden = keypadHiddenByDefault()

  // Caret: steady while typing, blinking 600 ms after the last key (iOS).
  const [typing, setTyping] = useState(false)
  const typingTimer = useRef<ReturnType<typeof setTimeout>>()
  // A refused key (a third decimal, too many digits) flashes the amount red.
  const [refused, setRefused] = useState(false)
  const refusedTimer = useRef<ReturnType<typeof setTimeout>>()
  // Max and an asset switch roll the number (NumberFlow) instead of retyping it.
  const [roll, setRoll] = useState<number | null>(null)
  useEffect(() => () => {
    clearTimeout(typingTimer.current)
    clearTimeout(refusedTimer.current)
  }, [])

  const onKey = (key: KeypadKey) => {
    setRoll(null)
    setTyping(true)
    clearTimeout(typingTimer.current)
    typingTimer.current = setTimeout(() => setTyping(false), 600)
    const { value, rejected } = applyKey(s.amountText, key)
    if (rejected) {
      setShake(n => n + 1)
      setRefused(true)
      clearTimeout(refusedTimer.current)
      refusedTimer.current = setTimeout(() => setRefused(false), 300)
      return false
    }
    s.setAmount(value)
    return true
  }

  const amountNumber = s.amountUnits / 1e6
  // Roll from the number on screen to the new one (Max, or the asset changed).
  const rollFrom = (apply: () => void) => {
    setRoll(amountNumber)
    apply()
  }
  useEffect(() => {
    setRoll(r => (r === null ? r : amountNumber))
  }, [amountNumber])

  const display = formatAmountInput(s.amountText, lng)
  const isEmpty = !s.amountText
  const issue = s.amountIssue ? amountIssueMessage(s.amountIssue, t, s.setMax) : undefined
  const danger = issue?.tone === 'danger'
  const amountWrong = danger && !!issue?.amountAtFault
  const unitPrice = s.token === 'USDT' ? s.usdPrice : s.usdPerTrx
  const usd = unitPrice !== undefined && s.amountUnits > 0
    ? formatUsd((s.amountUnits / 1e6) * unitPrice, lng)
    : undefined
  // At zero the line still informs (Walt "1 GRAM ≈ 38.49 UAH"), so the block never reflows.
  const rate = unitPrice !== undefined
    ? t('send.rate', { defaultValue: '1 {{token}} ≈ {{price}}', token: s.token, price: formatUsd(unitPrice, lng) })
    : undefined
  // Over the balance with something to send: the useful fix is Max, not Receive.
  const overBalance = s.amountIssue?.kind === 'insufficient' && s.amountIssue.token === s.token && s.balance > 0
  const emptyBalance = s.balance <= 0
  const fix = overBalance
    ? { label: t('send.fix.useMax', { defaultValue: 'Use max {{amount}} {{token}}', amount: formatBalance(s.balance, lng), token: s.token }), onClick: s.setMax }
    : issue?.fix ?? (emptyBalance
      ? amountIssueMessage({ kind: 'insufficient', token: s.token }, t, s.setMax).fix
      : undefined)
  const hasRecipient = !!s.address && !s.recipientIssue
  const fontPx = heroFontPx(display.length + Math.ceil(s.token.length * 0.6))
  const chars = Array.from(display)

  // The amount shrinks as it grows (perf): the font size steps at once and a transform
  // scale springs from the old size to the new one (same spring as before), so typing
  // no longer re-lays out the text on every frame of the spring.
  const fontScale = useMotionValue(1)
  const prevFont = useRef(fontPx)
  const outputRef = useRef<HTMLOutputElement>(null)
  useLayoutEffect(() => {
    const from = prevFont.current / fontPx * fontScale.get()
    prevFont.current = fontPx
    if (from === 1 || reduced) {
      fontScale.set(1)
      return
    }
    fontScale.set(from)
    // Motion writes the scale on its next frame; the first paint must not show the new
    // size at the old scale.
    if (outputRef.current)
      outputRef.current.style.transform = `scale(${from})`
    const controls = animate(fontScale, 1, SHRINK_SPRING)
    return () => controls.stop()
  }, [fontPx, fontScale, reduced])

  // The moment it goes over the balance: shake the number (6 pt, 3 cycles, 300 ms)
  // and play the error haptic once (the keypad already played the tap).
  const prevWrong = useRef(false)
  useEffect(() => {
    if (amountWrong && !prevWrong.current) {
      setShake(n => n + 1)
      hapticNotify('error')
    }
    prevWrong.current = amountWrong
  }, [amountWrong])

  const red = amountWrong || refused
  const fiatLine = danger ? undefined : (usd ? `≈ ${usd}` : rate ?? '')
  const tapMax = () => {
    hapticSelection()
    rollFrom(s.setMax)
  }
  // Stable handlers (perf): the memoised keypad and chips skip re-rendering per keystroke.
  const stableOnKey = useStableCallback(onKey)
  const stablePick = useStableCallback((v: number) => rollFrom(() => s.setAmount(String(v))))
  const stableMax = useStableCallback(tapMax)
  const stableEnter = useStableCallback(() => cta?.enabled && !cta.loading && cta.onClick())
  const stableEscape = useStableCallback(() => navigateBack())

  return (
    <div data-keypad-screen className="flex min-h-0 flex-1 flex-col">
      {/* One group (amount, conversion, balance with Max, asset chip, fee) centred
          in the space above the keypad: no dead bands (Walt ref-08). */}
      <div className="-mx-4 flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 [scrollbar-width:none]">
        <div className="min-h-2 flex-1" />
        <m.div
          key={shake}
          animate={shake && !reduced ? { x: [0, -6, 6, -6, 6, -6, 0] } : { x: 0 }}
          transition={{ duration: DURATION.base, ease: 'easeInOut' }}
          className="flex max-w-full justify-center px-2"
        >
          <m.output
            ref={outputRef}
            aria-live="polite"
            aria-label={t('send.amountLabel', { defaultValue: 'Amount: {{amount}} {{token}}', amount: display, token: s.token })}
            // kit-exception: the hero size is measured from the digit count and spring-scaled per keystroke (Walt ref-08); the type ramp is fixed, so the measured px rides over text-amount.
            style={{ fontSize: `${fontPx}px`, lineHeight: 1.15, scale: fontScale }}
            // The amount ramp (700, -0.02em, tabular digits), its size replaced by the measured px.
            // A plain list, not cn(): twMerge does not know the amount ramp and would strip it next to a colour.
            className={`text-amount flex min-w-0 items-baseline whitespace-nowrap transition-colors duration-150 ${red ? 'text-ds-danger' : 'text-ds-text'}`}
          >
            {roll !== null
              ? (
                  <NumberFlow
                    value={roll}
                    locales={lng}
                    format={{ maximumFractionDigits: 6, useGrouping: true }}
                    animated={!reduced}
                    className="tabular"
                  />
                )
              : (
                  <span className="flex items-baseline">
                    {isEmpty && <Caret reduced={!!reduced} steady={typing} />}
                    <AnimatePresence initial={false} mode="popLayout">
                      {chars.map((ch, i) => (
                        <m.span
                          // eslint-disable-next-line react/no-array-index-key -- position is the identity of a typed character
                          key={`${i}-${ch}`}
                          initial={reduced ? false : { y: '0.3em', opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { y: '0.3em', opacity: 0 }}
                          transition={{ duration: DURATION.swap, ease: [0.2, 0.8, 0.2, 1] }}
                          className="inline-block"
                        >
                          {ch}
                        </m.span>
                      ))}
                    </AnimatePresence>
                    {!isEmpty && <Caret reduced={!!reduced} steady={typing} />}
                  </span>
                )}
            {/* kit-exception: the ticker tracks the measured hero size at 0.6x (Walt ref-08); the type ramp has no proportional step. */}
            <Text aria-hidden weight="1" className="ml-1.5 shrink-0 text-ds-text-secondary" style={{ fontSize: '0.6em', lineHeight: 'inherit' }}>
              <AnimatePresence initial={false} mode="popLayout">
                <m.span
                  key={s.token}
                  className="inline-block"
                  initial={reduced ? false : { opacity: 0, y: '0.2em' }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: '-0.2em' }}
                  transition={{ duration: DURATION.fast }}
                >
                  {s.token}
                </m.span>
              </AnimatePresence>
            </Text>
          </m.output>
        </m.div>
        {padHidden && <Caption level="1" data-type-hint className="-mt-1 mb-1 text-ds-text-secondary">{t('keypad.typeAmount', 'Type the amount')}</Caption>}

        {/* Line 1, always filled: the reason in red, else the conversion (rate at zero), cross-faded. */}
        <div className="relative flex h-[22px] items-center" role={danger ? 'alert' : undefined}>
          <AnimatePresence initial={false} mode="popLayout">
            <m.span
              key={danger ? `!${issue.text}` : fiatLine}
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4 }}
              transition={{ duration: DURATION.swap }}
              className="block"
            >
              {danger
                ? <Subheadline level="1" className="text-center text-ds-danger">{issue.text}</Subheadline>
                : <Subheadline level="1" className="tabular text-center text-ds-text-secondary">{fiatLine}</Subheadline>}
            </m.span>
          </AnimatePresence>
        </div>
        {/* Line 2, 6 pt under it: the fix as an accent link, else the balance with a Max pill. */}
        <div className="mt-1.5 flex h-8 items-center">
          {fix && (danger || emptyBalance)
            ? (
                <Button
                  mode="plain"
                  size="s"
                  // 28 pt visible, 44 pt hit area.
                  className="relative !min-h-7 !px-1 !py-0 after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"
                  before={<CirclePlus className="size-4" strokeWidth={2} aria-hidden />}
                  onClick={fix.onClick}
                >
                  <Subheadline level="2" weight="3" Component="span">{fix.label}</Subheadline>
                </Button>
              )
            : (
                <Subheadline level="1" Component="div" className="tabular flex items-center gap-2 text-ds-text-secondary">
                  <span>{`${t('send.available', 'Available')} ${formatBalance(s.balance, lng)} ${s.token}`}</span>
                  <Button
                    type="button"
                    mode="bezeled"
                    size="s"
                    aria-pressed={s.draft.isMax}
                    data-send-max
                    // A small accent pill (Walt chip), 44 pt hit area from TGUI.
                    className="walt-chip walt-chip--sm"
                    onClick={tapMax}
                  >
                    {t('send.max', 'Max')}
                  </Button>
                </Subheadline>
              )}
        </div>
        {/* The asset chip right under the amount, the fee as a 13 pt hint under it. */}
        <div className="mt-4 flex flex-col items-center gap-2">
          <TokenPicker
            s={s}
            onBeforeOpen={() => setKeypadAway(true)}
            onAfterClose={() => setKeypadAway(false)}
            onPick={token => rollFrom(() => s.setToken(token))}
          />
          <FeeLine fee={s.fee} usdPerTrx={s.usdPerTrx} />
        </div>
        <div className="min-h-4 flex-1" />

        {hasRecipient && (
          <Section className="mb-4 w-full">
            <Cell
              Component="button"
              type="button"
              className="w-full text-left"
              onClick={onEditRecipient}
              aria-label={t('send.changeRecipient', 'Change recipient')}
              after={<Text className="text-ds-link">{t('send.change', 'Change')}</Text>}
            >
              <RecipientIdentity address={s.address} label={s.draft.label} username={s.draft.username} />
            </Cell>
          </Section>
        )}
      </div>

      {cta && (
        // The asset sheet owns the bottom while open: the CTA steps aside with the keypad.
        <div className={cn('shrink-0 px-2 pb-2 transition-opacity duration-150', keypadAway && 'pointer-events-none invisible opacity-0')} aria-hidden={keypadAway || undefined}>
          <AmountChips
            limit={s.maxAmountUnits / 1e6}
            locale={lng}
            label={t('send.quickAmounts', 'Quick amounts')}
            maxLabel={t('send.max', 'Max')}
            onPick={stablePick}
            onMax={stableMax}
          />
          <Button
            data-send-cta
            mode={cta.enabled ? 'filled' : 'gray'}
            size="l"
            stretched
            disabled={!cta.enabled}
            loading={cta.loading}
            onClick={cta.onClick}
            // Disabled is one flat neutral fill with a hint label (Walt), not a dimmed accent.
            className={cn('!rounded-full', !cta.enabled && '!bg-ds-fill-solid !opacity-100 [&_*]:!text-ds-text-tertiary')}
          >
            {cta.text}
          </Button>
        </div>
      )}

      <m.div
        // Full-bleed, into the layout's bottom padding and the safe area (iOS keyboard).
        data-keypad-dock
        style={padHidden ? undefined : KEYPAD_DOCK_STYLE}
        initial={false}
        animate={keypadAway ? { y: '100%', opacity: 0 } : { y: 0, opacity: 1 }}
        transition={reduced ? { duration: 0 } : { duration: DURATION.dipIn, ease: EASE_IOS }}
      >
        <Keypad
          onKey={stableOnKey}
          decimal={decimalSeparator(lng)}
          captureKeyboard={!keypadAway}
          onEnter={stableEnter}
          onEscape={stableEscape}
          label={t('send.keypad', 'Amount keypad')}
          backspaceLabel={t('send.delete', 'Delete')}
          // The home indicator inset of the iOS keyboard (34 pt), or the real safe area when larger.
          style={KEYPAD_SAFE_PADDING}
        />
      </m.div>
    </div>
  )
}

/** Full-height 2 pt text caret in the accent (Walt ref-08): steady while typing, a 1 s blink when idle. */
function Caret({ reduced, steady }: { reduced: boolean, steady: boolean }) {
  const still = reduced || steady
  return (
    <m.span
      aria-hidden
      className="mx-[3px] inline-block h-[0.9em] w-[2px] shrink-0 self-center rounded-full bg-ds-accent"
      animate={still ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
      transition={still ? { duration: 0 } : { duration: 1, times: [0, 0.5, 0.5, 1], repeat: Infinity, ease: 'linear' }}
    />
  )
}
