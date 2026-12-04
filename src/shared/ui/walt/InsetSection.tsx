import type { ReactNode } from 'react'
import { Section } from '@telegram-apps/telegram-ui'

/**
 * Walt inset grouped section (WALT-SYSTEM.md "Global"): a TGUI Section whose card is
 * radius 12 on section_bg, with the header OUTSIDE above it (15 pt hint, sentence case)
 * and the footer under it (13 pt hint). The metrics come from walt.css, so a bare TGUI
 * Section looks the same; this wrapper adds the optional right-aligned header action.
 */
export function InsetSection({ header, action, footer, children, className, 'data-testid': testId }: {
  'header'?: ReactNode
  /** Right-aligned header action, e.g. "See all" (an accent link). */
  'action'?: ReactNode
  'footer'?: ReactNode
  'children': ReactNode
  'className'?: string
  'data-testid'?: string
}) {
  const head = action
    ? (
        <Section.Header>
          <span className="flex items-end justify-between gap-3">
            <span className="min-w-0 truncate">{header}</span>
            {action}
          </span>
        </Section.Header>
      )
    : header
  return (
    <Section header={head} footer={footer} className={className} data-testid={testId}>
      {children}
    </Section>
  )
}
