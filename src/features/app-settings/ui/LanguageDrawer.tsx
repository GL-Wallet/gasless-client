import { useAppSettingsStore } from '@/entities/app-settings'
import { supportedLanguages } from '@/shared/constants/languages'
import { hapticSelection } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { Cell, Modal, Navigation, Section } from '@telegram-apps/telegram-ui'
import { Check, Globe } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SettingsIcon } from './SettingsIcon'

/** Native name first, English name under it (Walt ref-43). */
const ENGLISH_NAMES = { en: 'English', uk: 'Ukrainian', ru: 'Russian' } as const

/** More row "Language · English" (current value on the right) that opens a TGUI Modal with the languages. */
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
        before={<SettingsIcon tone="purple"><Globe /></SettingsIcon>}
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
                subtitle={code === 'en' ? undefined : <span className="text-ds-text-secondary" lang="en">{ENGLISH_NAMES[code as keyof typeof ENGLISH_NAMES]}</span>}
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
