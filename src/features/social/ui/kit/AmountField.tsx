import type { ReactNode } from 'react'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'
import { useId } from 'react'
import { normalizeTypedAmount } from '../../model/amount'

/**
 * Amount as the hero (Walt keypad screen): a big centred number with the token
 * after it in grey, the native decimal keyboard, tabular digits. The text
 * shrinks for long amounts so 1,234,567.89 still fits at 360 px.
 */
export function AmountField({ value, onChange, token = 'USDT', label, hint, error, autoFocus, testId, presets }: {
  value: string
  onChange: (value: string) => void
  token?: string
  /** Accessible name; not shown. */
  label: string
  /** Line under the number (balance, USD value). */
  hint?: ReactNode
  /** Replaces the hint, in the danger colour. */
  error?: ReactNode
  autoFocus?: boolean
  testId?: string
  /** Quick amounts under the number (Walt amount screen). */
  presets?: { label: string, value: string }[]
}) {
  const id = useId()
  const length = Math.max(value.length, 1)
  const size = length > 9 ? 'text-[34px]' : length > 6 ? 'text-[44px]' : 'text-[56px]'
  return (
    <div className="flex flex-col items-center gap-2 py-4">
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={cn('flex max-w-full items-baseline justify-center gap-2 font-bold leading-none tracking-tight', size)}>
        <input
          id={id}
          data-testid={testId}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          enterKeyHint="done"
          placeholder="0"
          value={value}
          onChange={(e) => {
            const next = normalizeTypedAmount(e.target.value)
            if (next !== null)
              onChange(next)
          }}
          aria-invalid={!!error}
          style={{ width: `${length + 0.4}ch` }}
          className="tabular min-w-[1.4ch] bg-transparent text-right text-ds-text caret-ds-accent outline-none placeholder:text-ds-text-tertiary"
        />
        <span className="text-ds-text-secondary">{token}</span>
      </div>
      <Subheadline level="1" Component="p" className={cn('min-h-5', error ? 'text-ds-danger' : 'text-ds-text-secondary')} aria-live="polite">
        {error ?? hint}
      </Subheadline>
      {presets && presets.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-2" role="group" aria-label={label}>
          {presets.map(p => (
            <Button
              key={p.label}
              type="button"
              mode={p.value === value ? 'bezeled' : 'gray'}
              size="s"
              className="min-h-11 min-w-16 !rounded-full"
              aria-pressed={p.value === value}
              onClick={() => {
                hapticSelection()
                onChange(p.value)
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
