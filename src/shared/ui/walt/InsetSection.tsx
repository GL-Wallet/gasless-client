import type { ReactNode } from 'react'
import { Section } from '@telegram-apps/telegram-ui'

/**
 * Walt inset grouped section (WALT-SYSTEM.md "Global"): a TGUI Section whose card is
 * radius 12 on section_bg, with the header OUTSIDE above it (15 pt hint, sentence case)
 * and the footer under it (13 pt hint). The metrics come from walt.css, so a bare TGUI
 * Section looks the same; this wrapper adds the optional right-aligned header action.
 *
 * The header is rendered here, not through TGUI's `Section.Header`: that component hardcodes
 * `Component: "h1"` (SectionHeader.js:22), so every section became a top-level heading —
 * Activity had 21 `<h1>`s and Home had none, leaving no single page title for a screen
 * reader. `walt-section-header` carries the same walt.css metrics the TGUI header used.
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
  const head = header
    ? (
        <div className="walt-section-header">
          <span className="walt-section-header__title">{header}</span>
          {action}
        </div>
      )
    : undefined
  return (
    <Section header={head} footer={footer} className={className} data-testid={testId}>
      {children}
    </Section>
  )
}
