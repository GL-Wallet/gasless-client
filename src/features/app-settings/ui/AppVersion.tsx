import { useTranslation } from 'react-i18next'
import { version } from '../../../../package.json'

/** "Gasless 1.2.3": the left-aligned footnote under the legal links card (Walt ref-38). */
export function AppVersion() {
  const { t } = useTranslation()
  return <span className="tabular block pt-1.5">{t('more.about.version', { defaultValue: 'Gasless {{version}}', version })}</span>
}

/** The artwork credit, under the support / FAQ card. */
export function StickerCredit() {
  const { t } = useTranslation()
  return <>{t('more.about.stickers', 'Stickers: Telegram animated emoji')}</>
}
