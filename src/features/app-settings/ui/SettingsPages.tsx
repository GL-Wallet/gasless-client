import type { ReactNode } from 'react'
import type { StickerName } from '@/shared/ui/illustrations'
import { Avatar, Cell, Section, Switch, Text, Title } from '@telegram-apps/telegram-ui'
import { Check, ScanFace } from 'lucide-react'
import { m } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { useAppSettingsStore } from '@/entities/app-settings'
import { useWallet } from '@/entities/wallet'
import { useNotificationsPrompt } from '@/features/notifications'
import { supportedLanguages } from '@/shared/constants/languages'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward, SPRING } from '@/shared/lib/motion'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { hapticSelection } from '@/shared/lib/telegram'
import { HiddenAmount } from '@/shared/ui/hidden-amount'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import { BellGlyph, DollarGlyph, InsetSection, KeyGlyph, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { useSettingsItems } from '../model/useSettingsItems'

/**
 * A sub-page's top (GLASS-AND-LIFE C): its approved sticker popping in, a 22
 * title and a 15 sentence that says what the page is for. Fills the band that
 * Telegram's header leaves above the first card.
 */
function SubHero({ sticker, title, text, ambient }: { sticker: StickerName, title: ReactNode, text: ReactNode, ambient?: string }) {
  return (
    <header className="ml-hero" style={ambient ? { ['--ml-ambient' as string]: ambient } : undefined}>
      <span aria-hidden className="ml-ambient" />
      <m.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.pop}>
        <Sticker name={sticker} size={88} loop="once" />
      </m.span>
      <Title level="2" weight="1" Component="h1" className="text-ds-text">{title}</Title>
      <Text Component="span" className="walt-text-15 text-ds-text-secondary">{text}</Text>
    </header>
  )
}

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
    <InsetSection header={t('shared.lang.label', 'Language')} footer={t('more.language.footer', 'More languages are coming soon.')}>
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
    <>
      <SubHero
        sticker={STICKER_FOR.notificationsOptIn}
        title={isOn ? t('more.notifications.heroOn', 'Notifications are on') : t('more.notifications.hero', 'Know when money lands')}
        text={t('more.notifications.heroText', 'Gasless messages you in Telegram when USDT arrives or a transfer is done.')}
      />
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
    </>
  )
}

/** Passcode & biometrics page: change passcode, then the biometric unlock switch (same handler as before). */
export function SecuritySettings() {
  const { t } = useTranslation()
  const { isBiometryEnabled, isBiometryAvailable, handleSwitchBiometry } = useSettingsItems()
  const unavailable = isBiometryAvailable === false
  return (
    <>
      <SubHero
        sticker={STICKER_FOR.securityTip}
        ambient="var(--ds-tile-green)"
        title={t('more.security.hero', 'Your wallet is locked')}
        text={isBiometryEnabled
          ? t('more.security.heroBio', 'Passcode and biometrics protect it on this device.')
          : t('more.security.heroPass', 'A passcode protects it on this device.')}
      />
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
            // `aria-label` is not redundant with the row text: when biometrics is unavailable
            // the Cell renders as a `div` (not a `label`), so the switch's visible text is a
            // sibling and the control had NO accessible name - the only unnamed control in the
            // app, on a security screen.
            after={<Switch aria-label={t('setting.useBiometrics', 'Use biometrics')} checked={!!isBiometryEnabled} disabled={unavailable} onChange={e => handleSwitchBiometry(e.target.checked)} />}
          >
            {t('setting.useBiometrics', 'Use biometrics')}
          </Cell>
        </InsetSection>
      )}
    </>
  )
}

const CURRENCIES = [
  { code: 'USD', name: 'US dollar' },
] as const

/**
 * Currency page (Walt ref-38 "Currency"): the one currency Gasless shows today,
 * checked, and an honest footer. USDT is pegged to the US dollar, so the $ figure
 * is the USDT amount; other currencies need a rate feed we don't have yet.
 */
export function CurrencySettings() {
  const { t, i18n } = useTranslation()
  const usdt = useWallet()?.balances?.USDT ?? 0
  const fmt = (v: number, style?: 'currency') => new Intl.NumberFormat(i18n.language, style ? { style, currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 }).format(v)
  return (
    <>
      <InsetSection
        header={t('more.currency', 'Currency')}
        footer={t('more.currencyPage.footer', 'Balances show in US dollars: 1 USDT is about $1. More currencies are coming.')}
      >
        {CURRENCIES.map(c => (
          <Cell
            key={c.code}
            before={<SettingsIcon color="green"><DollarGlyph /></SettingsIcon>}
            subtitle={t(`more.currencyPage.${c.code}`, c.name)}
            after={<Check className="size-[22px] text-ds-link" strokeWidth={2.5} aria-label={t('more.currencyPage.selected', 'Selected')} />}
            aria-current="true"
          >
            {c.code}
          </Cell>
        ))}
      </InsetSection>
      {/* What the setting changes, on the user's own balance. */}
      <InsetSection header={t('more.currencyPage.preview', 'How your balance shows')}>
        <Cell
          before={<Avatar size={40} src="/icons/usdt.png" aria-hidden />}
          subtitle={<span className="tabular">{`${fmt(usdt)} USDT`}</span>}
          after={<Text className="tabular text-ds-text"><HiddenAmount>{fmt(usdt, 'currency')}</HiddenAmount></Text>}
        >
          Tether USD
        </Cell>
      </InsetSection>
    </>
  )
}
