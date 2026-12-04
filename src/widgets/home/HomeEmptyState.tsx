import type { PropsWithClassname } from '@/shared/types/react'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { ArrowDownLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

import { receivePath } from './model'

export function HomeEmptyState({ className }: PropsWithClassname) {
  const { t } = useTranslation()

  return (
    <section
      className={cn('w-full rounded-lg border border-primary/30 bg-secondary/40 p-4 space-y-3', className)}
    >
      <div className="space-y-1">
        <h2 className="font-semibold">{t('home.empty.title')}</h2>
        <p className="text-sm text-muted-foreground">
          {t('home.empty.description')}
        </p>
      </div>
      <Button className="w-full" onClick={() => navigate(receivePath('empty_state'))}>
        <ArrowDownLeft className="size-4 mr-2" />
        {t('home.empty.button')}
      </Button>
    </section>
  )
}
