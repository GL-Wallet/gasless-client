import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Cell, Section } from '@telegram-apps/telegram-ui'
import { Link2, MessagesSquare, RotateCcw, ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** The four things a sender must know before a check exists (spec 003 §5). `children`: the consent row, in the same card. */
export function CheckWarnings({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const items: { key: string, Icon: LucideIcon, title: string, text: string }[] = [
    {
      key: 'money',
      Icon: Link2,
      title: t('social.checks.warn1Title', 'The link is the money'),
      text: t('social.checks.warn1', 'Whoever opens it first takes the USDT.'),
    },
    {
      key: 'private',
      Icon: MessagesSquare,
      title: t('social.checks.warn2Title', 'Send it privately'),
      text: t('social.checks.warn2', 'Never in groups or channels.'),
    },
    {
      key: 'reclaim',
      Icon: RotateCcw,
      title: t('social.checks.warn3Title', 'You can take it back'),
      text: t('social.checks.warn3', 'Reclaim it in “Your checks” until it is claimed.'),
    },
    {
      key: 'scam',
      Icon: ShieldAlert,
      title: t('social.checks.warn4Title', 'We never ask you to verify'),
      text: t('social.checks.warn4', 'A link that asks you to “verify” a wallet is a scam.'),
    },
  ]
  return (
    <Section
      className="[&>div]:!rounded-2xl"
      header={<Section.Header className="[&_*]:!normal-case">{t('social.checks.warnTitle', 'Before you create it')}</Section.Header>}
      data-testid="check-warnings"
    >
      {items.map(({ key, Icon, title, text }) => (
        <Cell
          key={key}
          multiline
          before={(
            <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-ds-warning-bg text-ds-warning">
              <Icon className="size-[18px]" />
            </span>
          )}
          subtitle={<span className="text-ds-text-secondary">{text}</span>}
        >
          {title}
        </Cell>
      ))}
      {children}
    </Section>
  )
}
