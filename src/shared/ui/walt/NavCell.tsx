import type { CellProps } from '@telegram-apps/telegram-ui'
import type { ReactNode } from 'react'
import { Cell, Navigation } from '@telegram-apps/telegram-ui'

/**
 * Walt navigation row: title 17, an optional value right-aligned in hint colour, and the
 * small hint chevron (TGUI Navigation). Height 52 one-line / 62 two-line (walt.css).
 */
export function NavCell({ value, ...props }: Omit<CellProps, 'after'> & { value?: ReactNode }) {
  return <Cell {...props} after={<Navigation>{value}</Navigation>} />
}
