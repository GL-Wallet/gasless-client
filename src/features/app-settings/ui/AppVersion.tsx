import { Caption } from '@telegram-apps/telegram-ui'

import { useTranslation } from 'react-i18next'
import { version } from '../../../../package.json'

/** "Gasless 1.2.3" and the artwork credit: the footer of the legal links card (Walt ref-38). */
export function AppVersion() {
  const { t } = useTranslation()

  return (
    <Caption level="1" Component="p" className="tabular block pt-2 text-center text-ds-text-secondary">
      {t('more.about.version', { defaultValue: 'Gasless {{version}}', version })}
      <br />
      {t('more.about.stickers', 'Stickers: Telegram animated emoji')}
    </Caption>
  )
}
