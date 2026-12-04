import type { CellProps } from '@telegram-apps/telegram-ui'
import type { ReactNode } from 'react'
import { Cell, Text } from '@telegram-apps/telegram-ui'
import { Icon16Chevron } from '@telegram-apps/telegram-ui/dist/icons/16/chevron'

/**
 * Walt navigation row: title 17, an optional value right-aligned in hint colour (17),
 * 8 pt, then the small hint chevron. TGUI Navigation drops the chevron next to a value
 * on the base platform, so the chevron is drawn here on every platform (walt.css).
 */
export function NavCell({ value, ...props }: Omit<CellProps, 'after' | 'value'> & { value?: ReactNode }) {
  const hasValue = value !== undefined && value !== null && value !== ''
  return (
    <Cell
      {...props}
      after={(
        <span className="walt-nav">
          {hasValue && <Text className="walt-nav__value">{value}</Text>}
          <Icon16Chevron className="walt-nav__chevron" aria-hidden />
        </span>
      )}
    />
  )
}
