import type { ReactNode } from 'react'
import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Button, Subheadline } from '@telegram-apps/telegram-ui'
import { useId } from 'react'
import { normalizeAmountInput } from '../../model/amount'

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
  // Walt amount entry (ref-08): 56 bold, stepping down to 44 and 34 as the number grows.
  const size = length > 9 ? 'walt-amount--m' : length > 6 ? 'walt-amount--l' : ''
  return (
    <div className="flex flex-col items-center gap-2 py-4">
      {/* kit-exception: screen-reader label for the bare amount input (TGUI Input is a boxed field) */}
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={cn('walt-amount flex max-w-full items-baseline justify-center gap-2', size)}>
        {/* kit-exception: Walt's borderless big-number entry; TGUI has no such input */}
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
            const next = normalizeAmountInput(e.target.value)
            if (next !== null)
              onChange(next)
          }}
          aria-invalid={!!error}
          style={{ width: `${length + 0.4}ch` }}
          className="tabular min-w-[1.4ch] bg-transparent text-right text-ds-text caret-ds-accent outline-none placeholder:text-ds-text-tertiary"
        />
        <span className="walt-amount__unit">{token}</span>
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
