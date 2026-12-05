import { Button, IconButton, Text } from '@telegram-apps/telegram-ui'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { useAddToHome } from '../model/useAddToHome'

// Dark end under the text (white on --ds-hero >= 4.5:1, tokens.css), light end under the art.
const HERO_BG = 'linear-gradient(90deg, var(--ds-hero) 0%, var(--ds-hero) 55%, var(--ds-accent) 100%)'

/**
 * The quiet second chance (Walt Settings banner): only while the shortcut can
 * be added and the user has not hidden it on this device. One action, and a
 * close button that hides it here for good.
 */
export function AddToHomeCard({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { canAdd, hidden, add, hide } = useAddToHome()
  if (!canAdd || hidden)
    return null
  return (
    <section
      aria-labelledby="a2hs-card-title"
      className={`relative flex items-center gap-3 overflow-hidden rounded-card py-4 pl-4 pr-2 text-ds-on-accent shadow-e1 ${className ?? ''}`}
      style={{ background: HERO_BG }}
    >
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <Text weight="2" Component="h2" id="a2hs-card-title" className="text-balance text-body">{t('addToHome.title', 'Open Gasless in one tap')}</Text>
        <Text Component="p" className="text-subhead">{t('addToHome.cardText', 'Add it to your home screen.')}</Text>
        <Button type="button" mode="white" size="m" className="mt-2 !text-ds-hero" onClick={() => add()}>
          {t('addToHome.addShort', 'Add')}
        </Button>
      </div>
      <Sticker name={STICKER_FOR.addToHome} size={72} className="mr-3 mt-10 self-center" />
      <IconButton type="button" mode="plain" size="m" onClick={hide} aria-label={t('addToHome.hide', 'Hide')} className="glass-on-color !absolute right-2 top-2 !size-11 !text-ds-on-accent">
        <X className="size-5" aria-hidden />
      </IconButton>
    </section>
  )
}
