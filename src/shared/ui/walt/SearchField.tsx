import { cn } from '@/shared/lib/utils'
import { IconButton } from '@telegram-apps/telegram-ui'
import { Search, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/**
 * The search pill (iOS search bar, Walt ref-09): 44 tall, section_bg fill, a
 * magnifier, the field and a clear circle once there is text. Same look as the
 * Send recipient field.
 */
export function SearchField({ value, onChange, placeholder, label, className, 'data-testid': testId }: {
  'value': string
  'onChange': (value: string) => void
  'placeholder': string
  /** Accessible name; defaults to the placeholder. */
  'label'?: string
  'className'?: string
  'data-testid'?: string
}) {
  const { t } = useTranslation()
  return (
    <label className={cn('flex h-11 items-center gap-2 rounded-pill bg-tg-section pl-3.5 pr-1.5', className)}>
      <Search className="size-[18px] shrink-0 text-ds-text-secondary" aria-hidden />
      {/* kit-exception: the one filled pill field (Walt); TGUI Input is a boxed field inside a card. */}
      <input
        type="search"
        data-testid={testId}
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        className="h-11 min-w-0 flex-1 bg-transparent text-[17px] text-ds-text caret-[var(--tgui--button_color)] outline-none placeholder:text-ds-text-secondary [&::-webkit-search-cancel-button]:hidden"
        onChange={e => onChange(e.target.value)}
      />
      {value && (
        <IconButton mode="plain" size="s" aria-label={t('shared.clear', 'Clear')} className="!size-8 !rounded-full !p-0" onClick={() => onChange('')}>
          <XCircle className="size-[18px] text-ds-text-secondary" aria-hidden />
        </IconButton>
      )}
    </label>
  )
}
