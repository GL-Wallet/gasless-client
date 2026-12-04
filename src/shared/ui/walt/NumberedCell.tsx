import type { ReactNode } from 'react'
import { Caption, Cell } from '@telegram-apps/telegram-ui'

/**
 * Walt "How it works" row (ref-26): a 28 pt numbered circle, a title and a sub-line.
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
      before={<span aria-hidden className="walt-number">{icon ?? <Caption weight="2">{n}</Caption>}</span>}
      subtitle={subtitle}
      after={after}
      multiline={multiline}
    >
      {title}
    </Cell>
  )
}
