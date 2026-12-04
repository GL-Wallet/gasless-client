import type { ReactNode } from 'react'
import { hapticImpact } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Delete } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const
const LETTERS: Record<string, string> = {
  2: 'ABC',
  3: 'DEF',
  4: 'GHI',
  5: 'JKL',
  6: 'MNO',
  7: 'PQRS',
  8: 'TUV',
  9: 'WXYZ',
}

export interface KeypadExtraKey {
  /** Accessible name, e.g. "Use Face ID". */
  label: string
  icon: ReactNode
  onPress: () => void
}

export interface KeypadProps {
  /** A digit key, '0'–'9'. */
  onDigit: (digit: string) => void
  onBackspace: () => void
  /**
   * Shows the decimal key bottom-left (amount entry). The caller stores the
   * value with a dot; `decimalLabel` is only what the key shows.
   */
  onDecimal?: () => void
  /** Default ','. Pass the locale's separator for amounts. */
  decimalLabel?: string
  /** A custom bottom-left key (e.g. biometry on an unlock screen). Ignored when `onDecimal` is set. */
  extraKey?: KeypadExtraKey
  /** Phone-style letters under the digits (passcode screens). */
  letters?: boolean
  /** 'pin' looks like TGUI PinInput (passcode screens); 'pad' (default) is for amounts. */
  variant?: 'pad' | 'pin'
  disabled?: boolean
  /** Light impact haptic on key down. Default true. */
  haptics?: boolean
  /**
   * Also take digits, Backspace and , / . from a physical keyboard (desktop
   * clients). Default true. Ignored while focus is in a text field.
   */
  hardwareKeyboard?: boolean
  /** Accessible name of the key group. */
  label?: string
  className?: string
}

/**
 * Number pad of the app (Telegram Wallet style): passcode entry, and amount
 * entry on Send. Large keys on section surfaces, full width, thumb reach.
 *
 * Feedback is immediate and silent in motion: the key darkens on press (no
 * animation, it is hit dozens of times per flow) and a light haptic fires on
 * key down; the value commits on release, like native keys.
 */
export function Keypad({
  onDigit,
  onBackspace,
  onDecimal,
  decimalLabel = ',',
  extraKey,
  letters = false,
  variant = 'pad',
  disabled = false,
  haptics = true,
  hardwareKeyboard = true,
  label,
  className,
}: KeypadProps) {
  const { t } = useTranslation()

  // Latest callbacks for the window listener without re-subscribing per render.
  const handlers = useRef({ onDigit, onBackspace, onDecimal, disabled })
  handlers.current = { onDigit, onBackspace, onDecimal, disabled }

  useEffect(() => {
    if (!hardwareKeyboard)
      return
    const onKeyDown = (e: KeyboardEvent) => {
      const h = handlers.current
      if (h.disabled || e.metaKey || e.ctrlKey || e.altKey)
        return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]'))
        return
      if (/^\d$/.test(e.key)) {
        e.preventDefault()
        h.onDigit(e.key)
      }
      else if (e.key === 'Backspace') {
        e.preventDefault()
        h.onBackspace()
      }
      else if ((e.key === ',' || e.key === '.') && h.onDecimal) {
        e.preventDefault()
        h.onDecimal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hardwareKeyboard])

  // 'pin': TGUI PinInput's keys (iOS: 76 pt circles, base: 56 pt rounded tiles,
  // tertiary_bg). 'pad': flat tiles for amounts.
  const isPin = variant === 'pin'
  // Same 72 pt round keys on both platforms (Walt, iOS passcode).
  const pinKey = 'size-[72px] rounded-full'

  const tick = () => {
    if (haptics && !disabled)
      hapticImpact('light')
  }

  const key = (props: {
    id: string
    content: ReactNode
    ariaLabel: string
    onPress: () => void
    plain?: boolean
  }) => (
    <button
      key={props.id}
      type="button"
      disabled={disabled}
      aria-label={props.ariaLabel}
      onPointerDown={tick}
      onClick={props.onPress}
      className={cn(
        'flex select-none flex-col items-center justify-center text-ds-text outline-none [-webkit-tap-highlight-color:transparent] [touch-action:manipulation]',
        'focus-visible:ring-2 focus-visible:ring-ds-accent disabled:opacity-40',
        isPin ? cn(pinKey, 'justify-self-center') : 'h-14 rounded-[14px]',
        props.plain
          ? 'active:bg-ds-fill'
          : isPin
            ? 'bg-ds-surface shadow-e1 active:bg-ds-fill-strong'
            : 'bg-ds-surface shadow-e1 active:bg-ds-fill-strong',
      )}
    >
      {props.content}
    </button>
  )

  const digit = (d: string) => key({
    id: d,
    ariaLabel: d,
    onPress: () => onDigit(d),
    content: (
      <>
        <span className={cn('tabular leading-none', isPin ? 'text-[30px]' : 'text-[28px]')}>{d}</span>
        {letters && (
          <span aria-hidden className={cn('text-[10px] font-medium leading-3 tracking-[0.18em] text-ds-text-secondary', !LETTERS[d] && 'invisible')}>
            {LETTERS[d] ?? '·'}
          </span>
        )}
      </>
    ),
  })

  let bottomLeft: ReactNode = <span aria-hidden />
  if (onDecimal) {
    bottomLeft = key({
      id: 'decimal',
      ariaLabel: t('keypad.decimal', 'Decimal separator'),
      onPress: onDecimal,
      plain: true,
      content: <span className="text-[26px] leading-7">{decimalLabel}</span>,
    })
  }
  else if (extraKey) {
    bottomLeft = key({
      id: 'extra',
      ariaLabel: extraKey.label,
      onPress: extraKey.onPress,
      plain: true,
      content: <span className="[&_svg]:size-7">{extraKey.icon}</span>,
    })
  }

  return (
    <div
      role="group"
      aria-label={label ?? t('keypad.label', 'Number pad')}
      className={cn('grid w-full grid-cols-3', isPin ? 'mx-auto max-w-[288px] gap-x-6 gap-y-3' : 'gap-2', className)}
    >
      {DIGITS.map(digit)}
      {bottomLeft}
      {digit('0')}
      {key({
        id: 'backspace',
        ariaLabel: t('keypad.backspace', 'Delete'),
        onPress: onBackspace,
        plain: true,
        content: <Delete className="size-7" strokeWidth={1.75} />,
      })}
    </div>
  )
}
