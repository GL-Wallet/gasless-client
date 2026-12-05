import type { ReactNode } from 'react'
import type { IllustrationName } from './Illustration'
import type { PillAction } from '@/shared/ui/bottom-actions'
import type { KeypadKey } from '@/shared/ui/keypad'
import NumberFlow from '@number-flow/react'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { applyKey, decimalSeparator, formatAmountInput } from '@/features/wallet-actions/transfer'
import { hapticNotify, hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { PillActions } from '@/shared/ui/bottom-actions'
import { Keypad } from '@/shared/ui/keypad'
import { AmountDisplay } from '@/shared/ui/walt'
import { Illustration } from './Illustration'

/** One line of chips under the amount (quick amounts, Max). */
export interface AmountPreset { label: string, value: string }

/**
 * The social amount screen (request, check), the same grammar as Send (Walt ref-08):
 * the sticker while the amount is 0 (it fades out on the first digit), the big
 * AmountDisplay with per-digit roll-in, one sub line (hint, or the reason in red
 * plus a 6 pt shake), quick-amount chips, an optional slot (the note row), then the
 * CTA pill right above the shared Keypad pinned to the bottom edge.
 *
 * The value is the keypad text ("12.5"): parse it with amountTextToUnits (base units).
 */
export function AmountPad({ value, onChange, token = 'USDT', label, hint, error, presets, sticker, children, cta, keypadAway = false, testId }: {
  value: string
  onChange: (value: string) => void
  token?: string
  /** The keypad's accessible name. */
  label: string
  hint?: ReactNode
  /** Replaces the hint in red and shakes the amount. */
  error?: ReactNode
  presets?: AmountPreset[]
  sticker?: IllustrationName
  /** Under the chips (the note row). */
  children?: ReactNode
  cta: PillAction
  /** A sheet is open: the keypad slides away and stops taking the keyboard. */
  keypadAway?: boolean
  testId?: string
}) {
  const { t, i18n } = useTranslation()
  const lng = i18n.language
  const [shake, setShake] = useState(0)
  const [roll, setRoll] = useState<number | null>(null)
  const prevError = useRef(false)

  useEffect(() => {
    if (error && !prevError.current) {
      setShake(n => n + 1)
      hapticNotify('error')
    }
    prevError.current = !!error
  }, [error])

  const onKey = (key: KeypadKey) => {
    setRoll(null)
    const next = applyKey(value, key)
    if (next.rejected) {
      setShake(n => n + 1)
      return false
    }
    onChange(next.value)
    return true
  }

  const pickPreset = (p: AmountPreset) => {
    hapticSelection()
    setRoll(Number(p.value))
    onChange(p.value)
  }

  const display = formatAmountInput(value, lng)
  const chars = Array.from(display)
  const empty = !value
  const size = display.length > 9 ? 's' : display.length > 6 ? 'm' : 'l'

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid={testId}>
      <div className="flex min-h-0 flex-1 flex-col items-center">
        <div className="min-h-2 flex-1" />
        {sticker && (
          <div className="flex h-[72px] items-end justify-center" aria-hidden>
            <AnimatePresence initial={false}>
              {empty && (
                <m.div
                  key="sticker"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
                  transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                >
                  <Illustration name={sticker} size={64} />
                </m.div>
              )}
            </AnimatePresence>
          </div>
        )}
        <m.div
          key={shake}
          animate={shake ? { x: [0, -6, 6, -6, 6, -6, 0] } : { x: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="mt-2 flex max-w-full justify-center px-2"
        >
          <output aria-live="polite" aria-label={`${display} ${token}`} className={cn('transition-colors duration-150', error ? '[&_.tabular]:text-ds-danger' : '[&_.tabular]:text-ds-text')}>
            <AmountDisplay
              size={size}
              unit={token}
              value={roll !== null
                ? <NumberFlow value={roll} locales={lng} format={{ maximumFractionDigits: 6, useGrouping: true }} />
                : (
                    <span className={cn('inline-flex', empty && 'text-ds-text-tertiary')}>
                      <AnimatePresence initial={false} mode="popLayout">
                        {chars.map((ch, i) => (
                          <m.span
                            // eslint-disable-next-line react/no-array-index-key -- position is the identity of a typed character
                            key={`${i}-${ch}`}
                            initial={{ y: '0.3em', opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: '0.3em', opacity: 0 }}
                            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
                            className="inline-block"
                          >
                            {ch}
                          </m.span>
                        ))}
                      </AnimatePresence>
                    </span>
                  )}
            />
          </output>
        </m.div>
        <div className="flex min-h-[22px] items-center px-6" role={error ? 'alert' : undefined}>
          <Subheadline level="1" Component="p" className={cn('text-balance text-center', error ? 'text-ds-danger' : 'text-ds-text-secondary')}>
            {error ?? hint}
          </Subheadline>
        </div>
        {presets && presets.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label={t('social.common.quickAmounts', 'Quick amounts')}>
            {presets.map(p => (
              <Button
                key={p.label}
                type="button"
                mode={p.value === value ? 'bezeled' : 'gray'}
                size="s"
                // `walt-chip` pins height 32 with !important; these are tappable presets, so the
                // 44 pt floor has to win with its own !.
                className="walt-chip !min-h-11 min-w-14 transition-transform active:scale-95"
                aria-pressed={p.value === value}
                onClick={() => pickPreset(p)}
              >
                {p.label}
              </Button>
            ))}
          </div>
        )}
        <div className="min-h-4 flex-1" />
        {children && <div className="mb-3 w-full">{children}</div>}
      </div>

      <div className={cn('px-2 pb-2 transition-opacity duration-150', keypadAway && 'pointer-events-none invisible opacity-0')} aria-hidden={keypadAway || undefined}>
        <PillActions primary={cta} />
      </div>
      <m.div
        className="-mx-4"
        style={{ marginBottom: 'calc(-24px - var(--ds-safe-bottom))' }}
        initial={false}
        animate={keypadAway ? { y: '100%', opacity: 0 } : { y: 0, opacity: 1 }}
        transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
      >
        <Keypad
          onKey={onKey}
          decimal={decimalSeparator(lng)}
          captureKeyboard={!keypadAway}
          label={label}
          backspaceLabel={t('send.delete', 'Delete')}
          style={{ paddingBottom: 'max(var(--ds-safe-bottom), 34px)' }}
        />
      </m.div>
    </div>
  )
}
