import { useTranslation } from 'react-i18next'
import { useSessionExpired } from '@/shared/lib/net/session'
import { closeApp } from '@/shared/lib/telegram/closing'
// kit-exception: rendered outside TGUI's AppRoot (it must show even when the app tree cannot), so the token Button (a pill)
import { Button } from '@/shared/ui/button'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { HeroBlock } from '@/shared/ui/walt'

/**
 * The backend refused our initData (older than 24 h). Only a fresh launch from
 * the bot signs a new one, so the app offers to close instead of retrying.
 * Walt layout: a centred sticker, a 28 pt title, a hint, and Close in the thumb zone.
 */
export function SessionExpired() {
  const { t } = useTranslation()
  if (!useSessionExpired())
    return null
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      data-testid="session-expired"
      // kit-exception: a blocking full-screen state over every route (GLASS G: a route-level Placeholder in Part 2)
      className="ds-aa fixed inset-0 z-[60] flex flex-col bg-ds-bg px-4 pb-[calc(var(--ds-safe-bottom)+16px)]"
    >
      <div className="flex flex-1 items-center justify-center">
        <HeroBlock
          media={<Sticker name={STICKER_FOR.sessionExpired} size={112} />}
          titleAs="h2"
          titleId="session-expired-title"
          title={t('session.expired.title', 'Session expired')}
          subtitle={t('session.expired.text', 'Reopen Gasless from the bot to continue. Your wallet stays on this device.')}
        />
      </div>
      <Button className="w-full" size="lg" onClick={closeApp}>
        {t('session.expired.close', 'Close Gasless')}
      </Button>
    </div>
  )
}
