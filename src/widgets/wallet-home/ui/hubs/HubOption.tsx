import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar, Badge, Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/** One option in a method hub: icon tile, title, Walt-style facts subtitle, chevron. */
export function HubOption({ icon, title, subtitle, onClick, soon, tone, badge }: {
  icon: ReactNode
  /** Walt method-hub circle colour (a ds tile colour); default accent. Ignored for images. */
  tone?: 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'indigo' | 'purple' | 'gray'
  title: ReactNode
  subtitle: ReactNode
  onClick?: () => void
  /** Flag on, feature not merged yet: shown, not tappable. */
  soon?: boolean
  /** A short accent pill before the chevron that marks the recommended way ("Easiest"). */
  badge?: string
}) {
  const { t } = useTranslation()
  return (
    <Cell
      Component="button"
      type="button"
      // Not tappable yet, but at full contrast: a "Soon" badge says why (a faded row read as broken).
      aria-disabled={soon || undefined}
      className={cn('walt-hub-option w-full text-left', soon && 'pointer-events-none')}
      before={(
        <Avatar
          size={40}
          aria-hidden
          className={cn('[&_svg]:size-5', soon ? '!bg-ds-fill !text-ds-text-secondary' : '!text-ds-on-accent', !soon && !tone && '!bg-ds-accent')}
          style={tone && !soon ? { background: `var(--ds-tile-${tone})` } : undefined}
        >
          {icon}
        </Avatar>
      )}
      subtitle={<span className="text-ds-text-secondary">{subtitle}</span>}
      multiline
      after={soon
        ? <span className="rounded-full bg-ds-fill px-2 py-0.5 text-caption text-ds-text-secondary">{t('hub.soon', 'Soon')}</span>
        : badge
          ? (
              <span className="flex items-center gap-2">
                <Badge type="number" mode="primary" large>{badge}</Badge>
                <Navigation />
              </span>
            )
          : <Navigation />}
      onClick={soon ? undefined : onClick}
    >
      {title}
    </Cell>
  )
}

/**
 * A group of hub options. Pass an array (TGUI Section adds dividers per child).
 * `separate`: Walt's method hub (ref-11), each option is its own card, 12 pt apart.
 */
export function HubSection({ title, children, separate }: { title?: string, children: (ReactNode | false)[], separate?: boolean }) {
  if (separate) {
    const items = children.filter(Boolean)
    return (
      <div className="walt-header-8 flex flex-col gap-3">
        {items.map((child, i) => (
          // Options are static per render; their own keys live on the inner cell.
          // eslint-disable-next-line react/no-array-index-key
          <Section key={i} header={i === 0 && title ? <Section.Header className="[&_*]:!normal-case">{title}</Section.Header> : undefined}>
            {child}
          </Section>
        ))}
      </div>
    )
  }
  return (
    <Section header={title ? <Section.Header className="[&_*]:!normal-case">{title}</Section.Header> : undefined}>
      {children.filter(Boolean)}
    </Section>
  )
}
