import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar, Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/** One option in a method hub: icon tile, title, Walt-style facts subtitle, chevron. */
export function HubOption({ icon, title, subtitle, onClick, soon, tone }: {
  icon: ReactNode
  /** Walt method-hub circle colour (a ds tile colour); default accent. Ignored for images. */
  tone?: 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'indigo' | 'purple' | 'gray'
  title: ReactNode
  subtitle: ReactNode
  onClick?: () => void
  /** Flag on, feature not merged yet: shown, not tappable. */
  soon?: boolean
}) {
  const { t } = useTranslation()
  return (
    <Cell
      Component="button"
      type="button"
      disabled={soon}
      className={cn('walt-hub-option w-full text-left', soon && 'opacity-60')}
      before={(
        <Avatar
          size={40}
          aria-hidden
          className={cn('!text-ds-on-accent [&_svg]:size-5', !tone && '!bg-ds-accent')}
          style={tone ? { background: `var(--ds-tile-${tone})` } : undefined}
        >
          {icon}
        </Avatar>
      )}
      subtitle={<span className="text-ds-text-secondary">{subtitle}</span>}
      multiline
      after={soon
        ? <span className="rounded-full bg-ds-fill px-2 py-0.5 text-caption text-ds-text-secondary">{t('hub.soon', 'Soon')}</span>
        : <Navigation />}
      onClick={onClick}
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
