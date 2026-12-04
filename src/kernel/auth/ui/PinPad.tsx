import type { ReactNode } from 'react'
import { useReducedMotion } from '@/shared/lib/motion'
import { Keypad, PinDots } from '@/shared/ui/keypad'
import { Caption, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m, useAnimationControls } from 'motion/react'
import { useEffect } from 'react'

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
  /** Under the keypad: "Use Face ID" or "Forgot passcode?". */
  footer?: ReactNode
  backspaceLabel: string
}

/**
 * Passcode unlock screen (iOS lock screen, Walt ref-41): title, the app's one
 * set of passcode dots and its one keypad (the shared Keypad's `pin` variant,
 * the same keys as passcode setup), and one text action at the bottom.
 */
export function PinPad({ title, subtitle, length, value, onDigit, onBackspace, errorTick, error, disabled, footer, backspaceLabel }: PinPadProps) {
  const reduced = useReducedMotion()
  const controls = useAnimationControls()

  useEffect(() => {
    if (!errorTick || reduced)
      return
    // iOS wrong-passcode shake: 4 cycles, ±8 pt, 400 ms.
    void controls.start({ x: [0, -8, 8, -8, 8, -8, 8, -8, 8, 0], transition: { duration: 0.4, ease: 'easeInOut' } })
  }, [controls, errorTick, reduced])

  return (
    // Title, dots and keypad centred in the space above the footer; the footer
    // sits 32 pt above the safe area (Walt ref-41: "Forgot passcode?" low on the screen).
    <div className="flex w-full flex-1 flex-col items-center">
      <div className="min-h-4 flex-1" />
      <header className="flex flex-col items-center gap-1 px-6 text-center">
        <Title level="2" weight="2" Component="h1" className="!text-title2 text-ds-text">{title}</Title>
        {subtitle && <Subheadline level="2" className="tabular max-w-80 text-ds-text-secondary">{subtitle}</Subheadline>}
      </header>

      <m.div animate={controls} className="mt-6">
        <PinDots length={length} filled={value.length} state={error && value.length === length ? 'error' : 'idle'} />
      </m.div>
      {/* Reserved line 16 pt under the dots: the wrong-code message, so nothing moves. */}
      <div className="mt-3 flex h-5 items-center" role="alert" aria-live="assertive">
        {error && <Caption level="1" className="text-ds-danger">{error}</Caption>}
      </div>

      <div className="h-9 shrink-0" />

      <Keypad
        variant="pin"
        letters
        decimal={null}
        captureKeyboard
        disabled={disabled}
        label={title}
        backspaceLabel={backspaceLabel}
        onKey={k => (k === 'backspace' ? onBackspace() : k === 'decimal' ? false : onDigit(k))}
      />

      <div className="min-h-4 flex-1" />
      <div className="flex min-h-11 items-center pb-5">{footer}</div>
    </div>
  )
}
