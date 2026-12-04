import { useAppSettingsStore } from '@/entities/app-settings'
import { useNotificationsPrompt } from '@/features/notifications'
import { supportedLanguages } from '@/shared/constants/languages'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticSelection } from '@/shared/lib/telegram'
import { BellGlyph, InsetSection, KeyGlyph, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { Cell, Section, Switch } from '@telegram-apps/telegram-ui'
import { Check, ScanFace } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSettingsItems } from '../model/useSettingsItems'

/** Native name first, English name under it (Walt ref-43). */
const ENGLISH_NAMES = { en: 'English', uk: 'Ukrainian', ru: 'Russian' } as const

/** Language page (ref-43): one card, native name + English name, a check on the current one. */
export function LanguageSettings() {
  const updateSettings = useAppSettingsStore(store => store.updateSettings)
  const { t, i18n } = useTranslation()
  const langCode = t('shared.lang.code') as keyof typeof supportedLanguages

  const choose = (language: string) => {
    hapticSelection()
    i18n.changeLanguage(language)
    updateSettings({ language })
  }

  return (
    <InsetSection footer={t('more.language.footer', 'More languages are coming soon.')}>
      {Object.entries(supportedLanguages).map(([code, title]) => (
        <Cell
          key={code}
          Component="button"
          type="button"
          className="w-full text-left"
          aria-pressed={langCode === code}
          lang={code}
          subtitle={<span lang="en">{ENGLISH_NAMES[code as keyof typeof ENGLISH_NAMES]}</span>}
          after={langCode === code ? <Check className="size-[22px] text-ds-link" strokeWidth={2.5} aria-hidden /> : null}
          onClick={() => choose(code)}
        >
          {title}
        </Cell>
      ))}
    </InsetSection>
  )
}

/** Notifications page (ref-42): a header, icon rows with a subtitle and the state, a footer. */
export function NotificationsSettings() {
  const { t } = useTranslation()
  const { isOn, canEnable, status, enable } = useNotificationsPrompt()
  const busy = status === 'requesting'
  const footer = status === 'error'
    ? <Section.Footer><span role="alert" className="text-ds-danger">{t('notifications.prompt.error', 'Could not turn on notifications. Try again.')}</span></Section.Footer>
    : !isOn && !canEnable
        ? t('more.notifications.unsupported', 'Open Gasless in the Telegram app to turn them on.')
        : (
            <Section.Footer>
              <span className="walt-footnote block">{t('more.notifications.footer', 'The bot sends these messages in your Telegram chat with Gasless.')}</span>
              <span className="walt-footnote block">{t('more.notifications.footerOff', 'Turn them off at any time in the bot chat.')}</span>
            </Section.Footer>
          )
  return (
    <InsetSection header={t('more.notifications.title', 'Notifications')} footer={footer}>
      <Cell
        Component="label"
        before={<SettingsIcon color="red"><BellGlyph /></SettingsIcon>}
        subtitle={t('more.notifications.incomingText', 'USDT received, transfers done')}
        after={(
          <Switch
            aria-label={t('more.notifications.incoming', 'Transfers')}
            checked={isOn}
            // On is final here: the bot chat setting turns it off. Busy or unsupported: read-only.
            disabled={isOn || busy || !canEnable}
            onChange={(e) => {
              if (e.target.checked)
                enable()
            }}
          />
        )}
      >
        {t('more.notifications.incoming', 'Transfers')}
      </Cell>
    </InsetSection>
  )
}

/** Passcode & biometrics page: change passcode, then the biometric unlock switch (same handler as before). */
export function SecuritySettings() {
  const { t } = useTranslation()
  const { isBiometryEnabled, isBiometryAvailable, handleSwitchBiometry } = useSettingsItems()
  const unavailable = isBiometryAvailable === false
  return (
    <>
      <InsetSection
        header={t('more.security.passcodeHeader', 'Passcode')}
        footer={t('more.security.passcodeFooter', 'Protects this wallet on this device. Forgot it? Restore the wallet with its recovery phrase.')}
      >
        <NavCell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="green"><KeyGlyph /></SettingsIcon>}
          onClick={() => navigateForward(ROUTES.PASSCODE_UPDATE)}
        >
          {t('more.security.changePasscode', 'Change passcode')}
        </NavCell>
      </InsetSection>
      {isTelegramRuntime() && (
        <InsetSection
          header={t('more.security.biometryHeader', 'Biometrics')}
          footer={unavailable
            ? t('more.security.biometryUnavailable', 'Biometrics isn\'t available in this Telegram app or on this device.')
            : t('more.security.biometryFooter', 'Unlock Gasless with Face ID or your fingerprint instead of the passcode.')}
        >
          <Cell
            Component={unavailable ? 'div' : 'label'}
            className={unavailable ? 'walt-cell--disabled' : undefined}
            aria-disabled={unavailable || undefined}
            before={<SettingsIcon color="blue"><ScanFace /></SettingsIcon>}
            after={<Switch checked={!!isBiometryEnabled} disabled={unavailable} onChange={e => handleSwitchBiometry(e.target.checked)} />}
          >
            {t('setting.useBiometrics', 'Use biometrics')}
          </Cell>
        </InsetSection>
      )}
    </>
  )
}
