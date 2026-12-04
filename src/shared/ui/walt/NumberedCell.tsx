import type { ReactNode } from 'react'
import { Cell, Text } from '@telegram-apps/telegram-ui'

/**
 * Walt "How it works" row (ref-26): a 36 pt numbered circle (17 pt numeral), a title and a sub-line.
 * Pass `icon` instead of `n` for the last row (e.g. a gift).
 */
export function NumberedCell({ n, icon, title, subtitle, after, multiline = true }: {
  n?: number
  icon?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  after?: ReactNode
  multiline?: boolean
}) {
  return (
    <Cell
      before={<span aria-hidden className="walt-number">{icon ?? <Text>{n}</Text>}</span>}
      subtitle={subtitle}
      after={after}
      multiline={multiline}
    >
      {title}
    </Cell>
  )
}
