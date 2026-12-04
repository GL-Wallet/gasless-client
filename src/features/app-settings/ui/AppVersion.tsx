import { Caption } from '@telegram-apps/telegram-ui'

import { useTranslation } from 'react-i18next'
import { version } from '../../../../package.json'

/** "Gasless 1.2.3" under the last section (About). */
export function AppVersion() {
  const { t } = useTranslation()

  return (
    <Caption level="1" Component="p" className="tabular -mt-2 text-center text-ds-text-secondary">
      {t('more.about.version', { defaultValue: 'Gasless {{version}}', version })}
    </Caption>
  )
}
