import type { ReactNode } from 'react'
import type { SettingsIconColor } from '@/shared/ui/walt'
import { Caption, Cell, Text } from '@telegram-apps/telegram-ui'
import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useNotificationsPrompt } from '@/features/notifications'
import { SignOutCard } from '@/features/wallet-setup'
import { useWalletSetupEntry } from '@/features/wallet-setup/model/setupStatus'
import { ignoreAuthCancel, useAuth } from '@/kernel/auth'
import { PREVIEW } from '@/shared/config/features'
import { LINKS } from '@/shared/config/links'
import { supportedLanguages } from '@/shared/constants/languages'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { openExternalLink, shareURL } from '@/shared/lib/telegram'
import { useTheme } from '@/shared/ui/theme-provider'
import {
  AppearanceGlyph,
  BellGlyph,
  ChatGlyph,
  DocumentGlyph,
  DollarGlyph,
  GlobeGlyph,
  HelpGlyph,
  InsetSection,
  LayersGlyph,
  LinkGlyph,
  LockGlyph,
  MegaphoneGlyph,
  NavCell,
  SettingsIcon,
  WalletGlyph,
} from '@/shared/ui/walt'
import { useSettingsItems } from '../model/useSettingsItems'
import { AppearanceSheet, useAppearanceLabels } from './AppearanceSheet'
import { AppFooter } from './AppVersion'

/** The app's Telegram link (Mini App direct link); empty in local builds. */
const APP_LINK = (import.meta.env.VITE_APP_SHARE_LINK as string | undefined) || ''

function Row({ icon, color, children, value, onClick, badge, testId }: {
  icon: ReactNode
  color: SettingsIconColor
  children: ReactNode
  value?: string
  onClick?: () => void
  /** A pulsing red dot on the icon: something here needs the user (backup not done). */
  badge?: boolean
  testId?: string
}) {
  const tile = <SettingsIcon color={color}>{icon}</SettingsIcon>
  const before = badge
    ? (
        <span className="ml-badge-wrap">
          {tile}
          <span aria-hidden className="ml-badge" />
        </span>
      )
    : tile
  // Without onClick the row is a static fact: the value, no chevron.
  if (!onClick)
    return <Cell before={before} after={<Text className="walt-nav__value text-ds-text-secondary">{value}</Text>}>{children}</Cell>
  return (
    <NavCell Component="button" type="button" className="w-full text-left" before={before} value={value} onClick={onClick} data-testid={testId}>
      {children}
    </NavCell>
  )
}

/**
 * More tab, Walt pattern 2 (ref-37/38) under the profile header and tiles:
 * "General settings", the wallet group (wallets, the recovery phrase with a red
 * dot until it is saved, payroll), support (contact, FAQ, news, share), the
 * legal links in accent, and the footer (logo, version, "Made for Telegram"). Each row pushes its own page;
 * the danger zone lives on each wallet's own page.
 */
export function AppSettingsItems({ children }: { children?: ReactNode }) {
  const settings = useSettingsItems()
  const notifications = useNotificationsPrompt()
  // A connected wallet has no passcode, phrase or in-app key (spec 007).
  const external = isExternalWallet(useWallet())
  const { t } = useTranslation()
  const activeName = useWalletStore(s => s.addresses[s.activeIndex]?.name)
  const count = useWalletStore(s => s.addresses.length)
  const wallet = useWallet()
  const { entry } = useWalletSetupEntry(wallet?.address)
  const { authenticate } = useAuth()
  const backupPending = entry?.backup === 'pending'
  const langCode = t('shared.lang.code') as keyof typeof supportedLanguages
  const onOff = (on: boolean) => on ? t('more.value.on', 'On') : t('more.value.off', 'Off')
  const go = (to: string) => () => navigateForward(to)
  const { appearance } = useTheme()
  const appearanceLabels = useAppearanceLabels()
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const link = (url: string | undefined) => url ? () => openExternalLink(url) : undefined

  const support = [
    LINKS.support && <Row key="support" color="orange" icon={<ChatGlyph />} onClick={link(LINKS.support)}>{t('more.support.contact', 'Contact support')}</Row>,
    LINKS.faq && <Row key="faq" color="teal" icon={<HelpGlyph />} onClick={link(LINKS.faq)}>{t('more.support.faq', 'FAQ')}</Row>,
    LINKS.news && <Row key="news" color="yellow" icon={<MegaphoneGlyph />} onClick={link(LINKS.news)} testId="more-news">{t('more.support.news', 'News channel')}</Row>,
    APP_LINK && (
      <Row key="share" color="purple" icon={<Share2 strokeWidth={2.4} />} onClick={() => shareURL(APP_LINK, t('more.share.text', 'Gasless: a USDT wallet right in Telegram.'))} testId="more-share">
        {t('more.share.title', 'Share Gasless with friends')}
      </Row>
    ),
  ].filter(Boolean)
  const legal = [
    LINKS.terms && (
      <Cell key="terms" Component="button" type="button" className="walt-link-cell w-full text-left" onClick={link(LINKS.terms)}>
        <Text className="text-ds-link">{t('more.about.agreement', 'User Agreement')}</Text>
      </Cell>
    ),
    LINKS.privacy && (
      <Cell key="privacy" Component="button" type="button" className="walt-link-cell w-full text-left" onClick={link(LINKS.privacy)}>
        <Text className="text-ds-link">{t('more.about.privacyPolicy', 'Privacy Policy')}</Text>
      </Cell>
    ),
  ].filter(Boolean)

  return (
    <>
      <InsetSection header={t('more.section.general', 'General settings')}>
        <Row color="red" icon={<BellGlyph />} value={notifications.isOn || notifications.canEnable ? undefined : onOff(false)} onClick={go(ROUTES.SETTINGS_NOTIFICATIONS)}>
          {t('more.notifications.title', 'Notifications')}
        </Row>
        {external
          ? null
          : (
              // The passcode is always on for an in-app wallet (spec 007); the switch on that
              // page is biometry. Reporting only biometry here made the row read "Off" next to
              // the header chip's "Passcode on" - two answers about the same control.
              <Row color="green" icon={<LockGlyph />} value={settings.isBiometryEnabled ? t('more.security.biometryHeader', 'Biometrics') : onOff(true)} onClick={go(ROUTES.SETTINGS_SECURITY)}>
                {t('more.security.title', 'Passcode & biometrics')}
              </Row>
            )}
        <Row color="purple" icon={<GlobeGlyph />} value={supportedLanguages[langCode]} onClick={go(ROUTES.SETTINGS_LANGUAGE)}>
          {t('shared.lang.label', 'Language')}
        </Row>
        <Row color="indigo" icon={<AppearanceGlyph />} value={appearanceLabels[appearance]} onClick={() => setAppearanceOpen(true)}>
          {t('more.appearance.title', 'Appearance')}
        </Row>
        <Row color="gray" icon={<DollarGlyph />} value="USD" onClick={go(ROUTES.SETTINGS_CURRENCY)}>
          {t('more.currency', 'Currency')}
        </Row>
      </InsetSection>

      <InsetSection header={t('more.section.wallet', 'Wallet')}>
        {[
          <Row key="wallets" color="blue" icon={<WalletGlyph />} value={count > 1 ? String(count) : activeName} onClick={go(ROUTES.SETTINGS_WALLET)} testId="more-wallets">
            {t('more.wallets.title', 'Wallets')}
          </Row>,
          // The phrase is the only way back into an in-app wallet: a red dot until it is saved.
          !external && (
            <Row
              key="backup"
              color="orange"
              icon={<DocumentGlyph />}
              badge={backupPending}
              value={backupPending ? t('more.backup.pending', 'Not saved') : undefined}
              onClick={backupPending
                ? go(`${ROUTES.SEED_PHRASE}?from=home`)
                : () => authenticate({ redirectTo: ROUTES.BACKUP_MNEMONIC }).catch(ignoreAuthCancel)}
              testId="more-backup"
            >
              {t('more.backup.title', 'Recovery phrase')}
            </Row>
          ),
          // Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007).
          !external && (
            <Row key="batch" color="indigo" icon={<LayersGlyph />} onClick={go(ROUTES.BATCH)}>
              {t('more.payroll', 'Payroll and batch transfers')}
            </Row>
          ),
          !external && PREVIEW.paymentLinks && (
            <Cell key="links" before={<SettingsIcon color="blue"><LinkGlyph /></SettingsIcon>} after={<Caption level="1" className="text-ds-text-secondary">{t('hub.soon', 'Soon')}</Caption>}>
              {t('more.paymentLinks', 'Payment links')}
            </Cell>
          ),
        ].filter(Boolean)}
      </InsetSection>

      <AppearanceSheet open={appearanceOpen} onOpenChange={setAppearanceOpen} />

      {children}

      {support.length > 0 && <InsetSection header={t('more.section.support', 'Support')}>{support}</InsetSection>}
      {legal.length > 0 && <InsetSection>{legal}</InsetSection>}
      <SignOutCard />
      <AppFooter />
    </>
  )
}
