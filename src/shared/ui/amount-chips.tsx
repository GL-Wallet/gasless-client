import { Chip } from '@telegram-apps/telegram-ui'
import { memo } from 'react'
import { hapticSelection } from '@/shared/lib/telegram'

export const AMOUNT_PRESETS = [10, 50, 100] as const

/** The presets that fit: a chip larger than what can be sent is hidden, not disabled. */
export function visiblePresets(limit: number, presets: readonly number[] = AMOUNT_PRESETS): number[] {
  return presets.filter(v => v <= limit)
}

/**
 * Quick amounts above the keypad (Send, Exchange): "10 · 50 · 100 · Max" as kit
 * pills. Max calls the screen's own Max (the fee reserve stays with the caller).
 * Selection haptic on every tap; the caller rolls the number.
 */
/** Memoised (perf): pass stable onPick/onMax. */
export const AmountChips = memo(AmountChipsImpl)

function AmountChipsImpl({ limit, onPick, onMax, maxLabel, label, locale }: {
  /** The most the user can put in (the Max amount), in whole tokens. */
  limit: number
  onPick: (value: number) => void
  onMax: () => void
  maxLabel: string
  label: string
  locale?: string
}) {
  const shown = visiblePresets(limit)
  if (limit <= 0)
    return null
  const pill = '!min-h-11 !rounded-full !px-4 !bg-ds-surface outline-none transition-transform duration-100 focus-visible:ring-2 focus-visible:ring-ds-accent active:scale-95'
  return (
    <div role="group" aria-label={label} data-testid="amount-chips" className="flex justify-center gap-2 px-2 pb-2">
      {shown.map(v => (
        <Chip
          key={v}
          Component="button"
          type="button"
          mode="elevated"
          data-amount-chip={v}
          className={pill}
          onClick={() => {
            hapticSelection()
            onPick(v)
          }}
        >
          <span className="tabular text-ds-text">{new Intl.NumberFormat(locale).format(v)}</span>
        </Chip>
      ))}
      <Chip
        Component="button"
        type="button"
        mode="elevated"
        data-amount-chip="max"
        className={pill}
        onClick={onMax}
      >
        <span className="text-ds-link">{maxLabel}</span>
      </Chip>
    </div>
  )
}
