import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
import { Caption, Tappable } from '@telegram-apps/telegram-ui'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { version } from '../../../../package.json'

/** "Gasless 1.2.3". */
export function AppVersion() {
  const { t } = useTranslation()
  return <span className="tabular">{t('more.about.version', { defaultValue: 'Gasless {{version}}', version })}</span>
}

/** The artwork credit. */
export function StickerCredit() {
  const { t } = useTranslation()
  return <>{t('more.about.stickers', 'Stickers: Telegram animated emoji')}</>
}

/**
 * More footer: the original Gasless logo, "Gasless 1.0.5" and "Made for Telegram", centred
 * 13 hint. In dev builds seven taps on it open the storage debug page.
 */
export function AppFooter() {
  const { t } = useTranslation()
  const taps = useRef<number[]>([])
  // The original Gasless logo, picked for the theme (owner: the OG logo, not a redrawn mark).
  const { theme } = useTheme()
  const Logo = theme === 'dark' ? LogoDark : LogoLight

  const tap = () => {
    if (!import.meta.env.DEV)
      return
    const now = Date.now()
    taps.current = [...taps.current.filter(at => now - at < 3000), now]
    if (taps.current.length >= 7) {
      taps.current = []
      hapticImpact('heavy')
      navigateForward(ROUTES.CLOUD_STORAGE_DEBUG)
    }
  }

  return (
    <Tappable Component="div" className="ml-footer" onClick={tap} data-testid="more-footer">
      <Logo className="ml-footer__logo" />
      <Caption level="1" className="block"><AppVersion /></Caption>
      <Caption level="1" className="block">
        {t('more.about.madeFor', 'Made for Telegram')}
      </Caption>
      <Caption level="1" className="block"><StickerCredit /></Caption>
    </Tappable>
  )
}
