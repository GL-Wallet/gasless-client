import type { PropsWithClassname } from '@/shared/types/react'
import { receivePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'
import { Button } from '@telegram-apps/telegram-ui'
import { ArrowDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

/** Empty wallet: one card whose single filled button is the screen's primary action. */
export function HomeEmptyState({ className }: PropsWithClassname) {
  const { t } = useTranslation()

  return (
    <section className={cn('w-full rounded-2xl bg-tg-section p-4', className)}>
      <h2 className="text-headline text-ds-text">{t('home.empty.title')}</h2>
      <p className="mt-1 text-subhead text-ds-text-secondary">{t('home.empty.description')}</p>
      <Button
        className="mt-4"
        mode="filled"
        size="l"
        stretched
        before={<ArrowDown className="size-5" aria-hidden />}
        onClick={() => navigateForward(receivePath('empty_state'))}
      >
        {t('home.empty.button')}
      </Button>
    </section>
  )
}
