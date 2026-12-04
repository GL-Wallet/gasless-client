import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
// kit-exception: rendered outside TGUI's AppRoot (the providers crashed), so the token Button (a pill)
import { Button } from '@/shared/ui/button'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { HeroBlock } from '@/shared/ui/walt'
import { useTranslation } from 'react-i18next'

/**
 * Root error boundary fallback: a render error used to leave a bare "An error
 * has occurred" with no way out. The status-screen layout (sticker, title, one
 * sentence), Reload as the pill in the thumb zone, and the event id as a quiet
 * tap-to-copy line for support. Funds are on chain.
 */
export function CrashFallback({ eventId }: { eventId?: string }) {
  const { t } = useTranslation()
  const { copy, isCopied } = useCopyToClipboard()
  return (
    <div role="alert" data-testid="crash-fallback" className="flex min-h-[calc(100svh-var(--ds-safe-top)-var(--ds-safe-bottom)-48px)] flex-1 flex-col">
      <div className="flex flex-1 items-center justify-center">
        <HeroBlock
          media={<Sticker name={STICKER_FOR.genericError} size={112} />}
          titleAs="h1"
          title={t('startup.crash.title', 'Something went wrong')}
          subtitle={t('startup.crash.text', 'The app hit an error. Your funds are safe. Reload to continue.')}
        />
      </div>
      <div className="flex flex-col items-center gap-3">
        {eventId && (
          <button
            type="button"
            className="min-h-11 rounded-full px-4 font-mono text-[13px] text-ds-text-secondary active:opacity-70"
            onClick={() => copy(eventId)}
          >
            {isCopied ? t('send.copied', 'Copied') : `${t('shared.error.id')}: ${eventId.slice(0, 12)}`}
          </button>
        )}
        <Button className="w-full rounded-full" size="lg" onClick={() => window.location.reload()}>
          {t('startup.crash.reload', 'Reload')}
        </Button>
      </div>
    </div>
  )
}
