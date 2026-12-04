import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { Avatar, Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/** One option in a method hub: icon tile, title, Walt-style facts subtitle, chevron. */
export function HubOption({ icon, title, subtitle, onClick, soon }: {
  icon: ReactNode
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
      // Not tappable yet, but at full contrast: a "Soon" badge says why (a faded row read as broken).
      aria-disabled={soon || undefined}
      className={cn('w-full text-left', soon && 'pointer-events-none')}
      before={(
        <Avatar size={40} aria-hidden className={cn('[&_svg]:size-5', soon ? '!bg-ds-fill !text-ds-text-secondary' : '!bg-ds-accent !text-ds-on-accent')}>
          {icon}
        </Avatar>
      )}
      subtitle={<span className="text-ds-text-secondary">{subtitle}</span>}
      multiline
      after={soon
        ? <span className="rounded-full bg-ds-fill px-2 py-0.5 text-caption text-ds-text-secondary">{t('hub.soon', 'Soon')}</span>
        : <Navigation />}
      onClick={soon ? undefined : onClick}
    >
      {title}
    </Cell>
  )
}

/** A group of hub options. Pass an array (TGUI Section adds dividers per child). */
export function HubSection({ title, children }: { title?: string, children: (ReactNode | false)[] }) {
  return (
    <Section header={title ? <Section.Header className="[&_*]:!normal-case">{title}</Section.Header> : undefined}>
      {children.filter(Boolean)}
    </Section>
  )
}
