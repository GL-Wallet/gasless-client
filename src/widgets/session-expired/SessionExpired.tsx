import { useSessionExpired } from '@/shared/lib/net/session'
import { closeApp } from '@/shared/lib/telegram/closing'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { HeroBlock } from '@/shared/ui/walt'
import { Button } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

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
    // kit-exception: a blocking full-screen state over every route (GLASS G plans a route-level Placeholder in Part 2)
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
      <Button mode="filled" size="l" stretched className="ds-cta-pill" onClick={closeApp}>
        {t('session.expired.close', 'Close Gasless')}
      </Button>
    </div>
  )
}
