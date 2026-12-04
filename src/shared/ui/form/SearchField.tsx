import type { TextFieldProps } from './TextField'
import { CircleX, Search } from 'lucide-react'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'
import { FieldCircle } from './parts'
import { TextField } from './TextField'

export interface SearchFieldProps extends Omit<TextFieldProps, 'shape' | 'leading' | 'actions' | 'onChange' | 'value'> {
  value: string
  onValueChange: (value: string) => void
}

/** The search pill: magnifier, 16 pt text, a clear circle once there is text. */
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(({ value, onValueChange, ...props }, ref) => {
  const { t } = useTranslation()
  return (
    <TextField
      ref={ref}
      type="search"
      shape="pill"
      enterKeyHint="search"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      placeholder={t('form.search', 'Search')}
      aria-label={t('form.search', 'Search')}
      {...props}
      value={value}
      onChange={e => onValueChange(e.target.value)}
      leading={<Search className="size-[18px]" strokeWidth={2.2} aria-hidden />}
      actions={value
        ? (
            <FieldCircle tone="muted" aria-label={t('form.clear', 'Clear')} onClick={() => onValueChange('')}>
              <CircleX className="size-[18px]" aria-hidden />
            </FieldCircle>
          )
        : undefined}
    />
  )
})
SearchField.displayName = 'SearchField'
