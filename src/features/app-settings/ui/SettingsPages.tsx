import { useAppSettingsStore } from '@/entities/app-settings'
import { useNotificationsPrompt } from '@/features/notifications'
import { supportedLanguages } from '@/shared/constants/languages'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticSelection } from '@/shared/lib/telegram'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { Cell, Switch } from '@telegram-apps/telegram-ui'
import { ArrowDownLeft, Check, KeyRound, ScanFace } from 'lucide-react'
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
    <InsetSection header={t('setting.language.title', 'Language')}>
      {Object.entries(supportedLanguages).map(([code, title]) => (
        <Cell
          key={code}
          Component="button"
          type="button"
          className="w-full text-left"
          aria-pressed={langCode === code}
          lang={code}
          subtitle={<span lang="en">{ENGLISH_NAMES[code as keyof typeof ENGLISH_NAMES]}</span>}
          after={langCode === code ? <Check className="size-5 text-ds-link" aria-hidden /> : null}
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
    ? <span role="alert" className="text-ds-danger">{t('notifications.prompt.error', 'Could not turn on notifications. Try again.')}</span>
    : !isOn && !canEnable
        ? t('more.notifications.unsupported', 'Open Gasless in the Telegram app to turn them on.')
        : t('more.notifications.footer', 'The bot sends these messages in your Telegram chat with Gasless.')
  return (
    <InsetSection header={t('more.notifications.title', 'Notifications')} footer={footer}>
      <Cell
        Component="label"
        multiline
        before={<SettingsIcon color="green"><ArrowDownLeft /></SettingsIcon>}
        subtitle={t('more.notifications.incomingText', 'A message when USDT arrives and when a transfer finishes')}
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
  return (
    <>
      <InsetSection footer={t('more.security.passcodeFooter', 'The passcode protects this wallet on this device. If you forget it, restore the wallet with its recovery phrase.')}>
        <NavCell
          Component="button"
          type="button"
          className="w-full text-left"
          before={<SettingsIcon color="gray"><KeyRound /></SettingsIcon>}
          onClick={() => navigateForward(ROUTES.PASSCODE_UPDATE)}
        >
          {t('more.security.changePasscode', 'Change passcode')}
        </NavCell>
      </InsetSection>
      {isTelegramRuntime() && (
        <InsetSection
          footer={isBiometryAvailable === false
            ? t('more.security.biometryUnavailable', 'Biometrics isn\'t available in this Telegram app or on this device.')
            : t('more.security.biometryFooter', 'Unlock Gasless with Face ID or your fingerprint instead of the passcode.')}
        >
          <Cell
            Component="label"
            before={<SettingsIcon color="green"><ScanFace /></SettingsIcon>}
            after={<Switch checked={!!isBiometryEnabled} disabled={isBiometryAvailable === false} onChange={e => handleSwitchBiometry(e.target.checked)} />}
          >
            {t('setting.useBiometrics', 'Use biometrics')}
          </Cell>
        </InsetSection>
      )}
    </>
  )
}
