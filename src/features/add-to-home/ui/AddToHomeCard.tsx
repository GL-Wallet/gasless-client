import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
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
        <h2 id="a2hs-card-title" className="text-balance text-headline">{t('addToHome.title', 'Open Gasless in one tap')}</h2>
        <p className="text-subhead">{t('addToHome.cardText', 'Add it to your home screen.')}</p>
        <button
          type="button"
          onClick={() => add()}
          className="mt-2 h-11 rounded-full bg-ds-on-accent px-5 text-headline text-ds-hero outline-none active:opacity-80 focus-visible:ring-2 focus-visible:ring-ds-on-accent focus-visible:ring-offset-2 focus-visible:ring-offset-ds-hero"
        >
          {t('addToHome.addShort', 'Add')}
        </button>
      </div>
      <Sticker name={STICKER_FOR.addToHome} size={72} className="mr-3 mt-10 self-center" />
      <button
        type="button"
        onClick={hide}
        aria-label={t('addToHome.hide', 'Hide')}
        className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-full text-ds-on-accent outline-none active:bg-black/10 focus-visible:ring-2 focus-visible:ring-ds-on-accent"
      >
        <X className="size-5" aria-hidden />
      </button>
    </section>
  )
}
