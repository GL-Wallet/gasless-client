import type { ReactNode } from 'react'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Caption, Subheadline, Title } from '@telegram-apps/telegram-ui'
import { m, useAnimationControls, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

const KEYS = [
  ['1', ''],
  ['2', 'ABC'],
  ['3', 'DEF'],
  ['4', 'GHI'],
  ['5', 'JKL'],
  ['6', 'MNO'],
  ['7', 'PQRS'],
  ['8', 'TUV'],
  ['9', 'WXYZ'],
] as const

/** Solid delete glyph (iOS lock screen): a filled key shape with the × cut out. */
function BackspaceGlyph() {
  return (
    <svg viewBox="0 0 28 22" className="h-6 w-[30px]" aria-hidden>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M9.2 1.2A3 3 0 0 1 11.4.2H24a3.8 3.8 0 0 1 3.8 3.8v14a3.8 3.8 0 0 1-3.8 3.8H11.4a3 3 0 0 1-2.2-1L1 12.2a1.8 1.8 0 0 1 0-2.4L9.2 1.2Zm5.7 5.3a1 1 0 0 0-1.4 1.4L16.6 11l-3.1 3.1a1 1 0 1 0 1.4 1.4l3.1-3.1 3.1 3.1a1 1 0 0 0 1.4-1.4L19.4 11l3.1-3.1a1 1 0 0 0-1.4-1.4L18 9.6l-3.1-3.1Z"
      />
    </svg>
  )
}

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
 * Passcode screen (iOS lock screen, Walt ref-41): title, a row of dots that
 * fill as you type with a 120 ms pop (no accent "current" ring), 78 pt round
 * keys with letter sublabels on a 24 pt grid 56 pt under the dots, a solid
 * delete glyph on a transparent key, and one text action right under it. The
 * whole block sits a little above the centre, like the iOS lock screen.
 */
export function PinPad({ title, subtitle, length, value, onDigit, onBackspace, errorTick, error, disabled, footer, backspaceLabel }: PinPadProps) {
  const reduced = useReducedMotion()
  const controls = useAnimationControls()
  const latest = useRef({ onDigit, onBackspace, disabled })
  latest.current = { onDigit, onBackspace, disabled }

  useEffect(() => {
    if (!errorTick || reduced)
      return
    // iOS wrong-passcode shake: 4 cycles, ±8 pt, 400 ms.
    void controls.start({ x: [0, -8, 8, -8, 8, -8, 8, -8, 8, 0], transition: { duration: 0.4, ease: 'easeInOut' } })
  }, [controls, errorTick, reduced])

  // Hardware keyboard (desktop Telegram, tests).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (latest.current.disabled || e.metaKey || e.ctrlKey || e.altKey)
        return
      if (/^\d$/.test(e.key))
        latest.current.onDigit(e.key)
      else if (e.key === 'Backspace')
        latest.current.onBackspace()
      else
        return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const press = (digit: string) => {
    if (disabled)
      return
    hapticImpact('light')
    onDigit(digit)
  }

  const key = 'flex size-[78px] select-none flex-col items-center justify-center rounded-full outline-none [-webkit-tap-highlight-color:transparent] [touch-action:manipulation] focus-visible:ring-2 focus-visible:ring-ds-accent'

  const wrong = !!error && value.length === length

  return (
    // Title, dots and keypad centred in the space above the footer; the footer
    // sits 32 pt above the safe area (Walt ref-41: "Forgot passcode?" low on the screen).
    <div className="flex w-full flex-1 flex-col items-center">
      <div className="min-h-4 flex-1" />
      <header className="flex flex-col items-center gap-1 px-6 text-center">
        <Title level="2" weight="2" Component="h1" className="!text-title2 text-ds-text">{title}</Title>
        {subtitle && <Subheadline level="2" className="tabular max-w-80 text-ds-text-secondary">{subtitle}</Subheadline>}
      </header>

      <m.div
        animate={controls}
        role="img"
        aria-label={`${value.length} / ${length}`}
        className="mt-5 flex items-center gap-[15px]"
      >
        {Array.from({ length }, (_, i) => {
          const filled = i < value.length
          return (
            <m.span
              key={i}
              initial={false}
              animate={filled && !reduced ? { scale: [1, 1.25, 1] } : { scale: 1 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              className={cn(
                'size-[13px] rounded-full border-[1.5px] border-solid transition-colors duration-100',
                wrong
                  ? 'border-ds-danger bg-ds-danger'
                  : filled ? 'border-ds-text bg-ds-text' : 'border-ds-text-secondary bg-transparent',
              )}
            />
          )
        })}
      </m.div>
      {/* Reserved line 16 pt under the dots: the wrong-code message, so nothing moves. */}
      <div className="mt-3 flex h-5 items-center" role="alert" aria-live="assertive">
        {error && <Caption level="1" className="text-ds-danger">{error}</Caption>}
      </div>

      <div className="h-9 shrink-0" />

      <div role="group" aria-label={title} className="grid grid-cols-[repeat(3,78px)] gap-x-6 gap-y-4">
        {KEYS.map(([digit, letters]) => (
          <button
            key={digit}
            type="button"
            data-pin-key={digit}
            disabled={disabled}
            aria-label={digit}
            className={cn(key, 'bg-ds-pin-key transition-colors duration-75 active:bg-ds-pin-key-pressed')}
            onClick={() => press(digit)}
          >
            <span className="tabular text-pin-digit text-ds-text">{digit}</span>
            <span aria-hidden className="h-3 text-pin-letters text-ds-text">{letters}</span>
          </button>
        ))}
        <span aria-hidden />
        <button
          type="button"
          data-pin-key="0"
          disabled={disabled}
          aria-label="0"
          className={cn(key, 'bg-ds-pin-key transition-colors duration-75 active:bg-ds-pin-key-pressed')}
          onClick={() => press('0')}
        >
          <span className="tabular text-pin-digit text-ds-text">0</span>
          <span aria-hidden className="h-3" />
        </button>
        {/* Delete on the same round key surface as the digits (Walt ref-41). */}
        <button
          type="button"
          disabled={disabled || !value.length}
          aria-label={backspaceLabel}
          className={cn(key, 'bg-ds-pin-key text-ds-text transition-colors duration-75 active:bg-ds-pin-key-pressed')}
          onClick={() => {
            hapticImpact('light')
            onBackspace()
          }}
        >
          <BackspaceGlyph />
        </button>
      </div>

      <div className="min-h-4 flex-1" />
      <div className="flex min-h-11 items-center pb-5">{footer}</div>
    </div>
  )
}
