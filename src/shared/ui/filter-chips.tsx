import { hapticSelection } from '@/shared/lib/telegram'
import { cn } from '@/shared/lib/utils'
import { Caption, Chip } from '@telegram-apps/telegram-ui'

export interface FilterChip<T extends string> {
  value: T
  label: string
  /** Optional count shown after the label ("Failed 2"). */
  count?: number
}

/**
 * Horizontal filter pills (Activity, batch detail): TGUI Chips in a sideways
 * scroller (TGUI does not export HorizontalScroll). Each is a toggle button (aria-pressed), 44 px tall,
 * scrolls sideways when the labels don't fit (ru/uk run longer).
 * Selection haptic on change only.
 */
export function FilterChips<T extends string>({ items, value, onChange, label }: { items: FilterChip<T>[], value: T, onChange: (v: T) => void, label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(item => (
        <Chip
          key={item.value}
          Component="button"
          type="button"
          mode={value === item.value ? 'mono' : 'elevated'}
          aria-pressed={value === item.value}
          onClick={() => {
            if (item.value !== value)
              hapticSelection()
            onChange(item.value)
          }}
          className={cn(
            '!min-h-11 shrink-0 !rounded-full !px-4 outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ds-accent active:opacity-70',
            value === item.value ? '!bg-ds-accent !text-ds-on-accent' : '!bg-ds-surface !text-ds-text',
          )}
          after={item.count !== undefined && (
            <Caption level="1" className={cn('tabular', value === item.value ? '!text-ds-on-accent opacity-80' : '!text-ds-text-secondary')}>{item.count}</Caption>
          )}
        >
          {item.label}
        </Chip>
      ))}
    </div>
  )
}
