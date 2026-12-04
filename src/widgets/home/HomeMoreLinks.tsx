import type { PropsWithClassname } from '@/shared/types/react'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { Cell, Navigation, Section } from '@telegram-apps/telegram-ui'
import { Gift, Layers } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Referral and batch transfers: secondary entries, so plain Cells with a chevron. */
export function HomeMoreLinks({ className }: PropsWithClassname) {
  const { t } = useTranslation()
  const rows = [
    { key: 'referral', icon: <Gift />, label: t('referral.link'), to: ROUTES.REFERRAL },
    { key: 'batch', icon: <Layers />, label: t('batch.list.title'), to: ROUTES.BATCH },
  ]
  return (
    <Section className={className}>
      {rows.map(row => (
        <Cell
          key={row.key}
          Component="button"
          type="button"
          className="w-full text-left"
          multiline
          before={<span aria-hidden className="flex size-8 items-center justify-center rounded-lg bg-ds-accent-tint text-ds-link [&_svg]:size-5">{row.icon}</span>}
          after={<Navigation />}
          onClick={() => navigateForward(row.to)}
        >
          {row.label}
        </Cell>
      ))}
    </Section>
  )
}
