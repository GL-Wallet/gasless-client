import { Caption, Tappable } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'
import { LogoDark } from '@/shared/ui/logo/logo-dark'
import { LogoLight } from '@/shared/ui/logo/logo-light'
import { useTheme } from '@/shared/ui/theme-provider'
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
 * 13 hint.
 */
export function AppFooter() {
  const { t } = useTranslation()
  // The original Gasless logo, picked for the theme (owner: the OG logo, not a redrawn mark).
  const { theme } = useTheme()
  const Logo = theme === 'dark' ? LogoDark : LogoLight

  return (
    <Tappable Component="div" className="ml-footer" data-testid="more-footer">
      <Logo className="ml-footer__logo" />
      <Caption level="1" className="block"><AppVersion /></Caption>
      <Caption level="1" className="block">
        {t('more.about.madeFor', 'Made for Telegram')}
      </Caption>
      <Caption level="1" className="block"><StickerCredit /></Caption>
    </Tappable>
  )
}
