import type { ReactNode } from 'react'
import type { KeypadExtraKey } from '@/shared/ui/keypad'
import { Caption, Subheadline } from '@telegram-apps/telegram-ui'
import { AnimatePresence, m, useAnimationControls } from 'motion/react'
import { useEffect } from 'react'
import { useReducedMotion } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { Keypad, PinDots } from '@/shared/ui/keypad'

export interface PinPadProps {
  title: string
  subtitle?: string
  length: number
  value: string
  onDigit: (digit: string) => void
  onBackspace: () => void
  /** Increments on a wrong code: the dots shake (4 × 8 pt, 400 ms). */
  errorTick: number
  /** Shown in red under the dots after a wrong code (the dots turn red while it is full). */
  error?: string
  disabled?: boolean
  /** Under the keypad: "Forgot passcode?". */
  footer?: ReactNode
  /** The bottom-left key: the biometric glyph when Face ID / fingerprint is on. */
  extraKey?: KeypadExtraKey
  backspaceLabel: string
  /** The moment's sticker (STICKER_FOR key). Default: the unlock lock. */
  sticker?: keyof typeof STICKER_FOR
  /** A new value replays the sticker from its first frame. */
  playKey?: number
  /** Show the subtitle in the destructive colour (setup: the mismatch line takes the subtitle slot). */
  subtitleError?: boolean
  /** Paint every dot red (setup mismatch) without an error line under them. */
  dotsError?: boolean
  /**
   * Changes when the flow moves to its next entry (create, then repeat): the
   * title and dots slide in 24 pt from the right and fade (220 ms).
   */
  stepKey?: string
}

/**
 * Passcode unlock screen (iOS lock screen, Walt ref-41): a lock sticker, the
 * title and the dots centred in the space above the keypad; the keypad (the
 * shared Keypad's `pin` variant, the same keys as passcode setup) anchored at
 * the bottom, the biometric key in its bottom-left slot, and one accent text
 * action under it, 24 pt above the safe area.
 */
export function PinPad({ title, subtitle, length, value, onDigit, onBackspace, errorTick, error, disabled, footer, extraKey, backspaceLabel, sticker = 'unlock', playKey, subtitleError, dotsError, stepKey }: PinPadProps) {
  const reduced = useReducedMotion()
  const controls = useAnimationControls()

  useEffect(() => {
    if (!errorTick || reduced)
      return
    // iOS wrong-passcode shake: 4 cycles, ±8 pt, 400 ms.
    void controls.start({ x: [0, -8, 8, -8, 8, -8, 8, -8, 8, 0], transition: { duration: 0.4, ease: 'easeInOut' } })
  }, [controls, errorTick, reduced])

  return (
    // Fills the screen (100dvh minus the safe areas): the top group is centred in
    // the space above the keypad; the keypad sits at the bottom.
    <div
      className="flex w-full flex-1 flex-col items-center"
      style={{ minHeight: 'calc(var(--tg-viewport-stable-height, 100dvh) - var(--ds-safe-top) - var(--ds-content-safe-top) - var(--ds-safe-bottom) - 36px)' }}
    >
      <div className="relative flex w-full flex-1 flex-col items-center justify-center py-4">
        <Sticker name={STICKER_FOR[sticker]} size={64} loop="once" playKey={playKey} />
        <AnimatePresence initial={false} mode="popLayout">
          <m.div
            key={stepKey ?? 'pin'}
            className="flex flex-col items-center"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
          >
            <header className="mt-4 flex flex-col items-center gap-1 px-6 text-center">
              <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.01em] text-ds-text">{title}</h1>
              {subtitle && (
                <Subheadline level="2" role={subtitleError ? 'alert' : undefined} className={cn('tabular max-w-80 transition-colors duration-150', subtitleError ? 'text-ds-destructive' : 'text-ds-text-secondary')}>
                  {subtitle}
                </Subheadline>
              )}
            </header>

            <m.div animate={controls} className="mt-6">
              <PinDots length={length} filled={value.length} state={dotsError || (error && value.length === length) ? 'error' : 'idle'} />
            </m.div>
          </m.div>
        </AnimatePresence>
        {/* Reserved line under the dots: the wrong-code message, so nothing moves. */}
        <div className="mt-3 flex h-5 items-center" role="alert" aria-live="assertive">
          {error && <Caption level="1" className="text-ds-danger">{error}</Caption>}
        </div>
      </div>

      <Keypad
        variant="pin"
        letters
        decimal={null}
        extraKey={extraKey}
        captureKeyboard
        disabled={disabled}
        label={title}
        backspaceLabel={backspaceLabel}
        onKey={k => (k === 'backspace' ? onBackspace() : k === 'decimal' ? false : onDigit(k))}
      />

      <div className="flex min-h-11 items-center pb-2 pt-2">{footer}</div>
    </div>
  )
}
