import { useAppSettingsStore } from '@/entities/app-settings'
import { supportedLanguages } from '@/shared/constants/languages'
import { hapticSelection } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Cell, Modal, Navigation, Section } from '@telegram-apps/telegram-ui'
import { Check, Languages } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SettingsIcon } from './SettingsIcon'

/** Settings row "Language · English" that opens a TGUI Modal with the languages. */
export function LanguageDrawer() {
  const [isOpened, setIsOpened] = useState(false)

  const updateSettings = useAppSettingsStore(store => store.updateSettings)
  const { t, i18n } = useTranslation()

  const langCode = t('shared.lang.code') as keyof typeof supportedLanguages

  const handleChangeLanguage = (language: string) => {
    hapticSelection()
    i18n.changeLanguage(language)
    updateSettings({ language })
    setIsOpened(false)
  }

  return (
    <>
      <Cell
        Component="button"
        type="button"
        className="w-full text-left"
        before={<SettingsIcon><Languages /></SettingsIcon>}
        after={(
          <span className="flex items-center gap-1 text-ds-text-secondary">
            {supportedLanguages[langCode]}
            <Navigation />
          </span>
        )}
        onClick={() => setIsOpened(true)}
      >
        {t('shared.lang.label')}
      </Cell>
      <Modal
        className="!bg-ds-bg"
        open={isOpened}
        onOpenChange={setIsOpened}
        header={<ModalHeader>{t('setting.language.title')}</ModalHeader>}
      >
        <div className="pb-[calc(var(--ds-safe-bottom)+16px)]">
          <Section>
            {Object.entries(supportedLanguages).map(([code, title]) => (
              <Cell
                key={code}
                Component="button"
                type="button"
                className="w-full text-left"
                aria-pressed={langCode === code}
                lang={code}
                after={langCode === code ? <Check className="size-5 text-ds-link" aria-hidden /> : null}
                onClick={() => handleChangeLanguage(code)}
              >
                {title}
              </Cell>
            ))}
          </Section>
        </div>
      </Modal>
    </>
  )
}
