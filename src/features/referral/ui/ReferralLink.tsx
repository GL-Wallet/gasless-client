import type { PropsWithClassname } from '@/shared/types/react'
import { Section } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { ROUTES } from '@/shared/constants/routes'
import { cn } from '@/shared/lib/utils'
import { NavCell } from '@/shared/ui/walt'

/** A filled Walt card row (no outline) that opens referral. */
export function ReferralLink({ className }: PropsWithClassname) {
  const { t } = useTranslation()
  return (
    <Section className={cn('w-full', className)}>
      <NavCell onClick={() => navigate(ROUTES.REFERRAL)}>{t('referral.link')}</NavCell>
    </Section>
  )
}
