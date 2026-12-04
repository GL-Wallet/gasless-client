import type { SettingsIconColor } from '@/shared/ui/walt'
import type { ReactNode } from 'react'
import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { useNotificationsPrompt } from '@/features/notifications'
import { isFlagOn } from '@/shared/config/flags'
import { LINKS } from '@/shared/config/links'
import { supportedLanguages } from '@/shared/constants/languages'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { openExternalLink } from '@/shared/lib/telegram'
import { InsetSection, NavCell, SettingsIcon } from '@/shared/ui/walt'
import { Caption, Cell, Text } from '@telegram-apps/telegram-ui'
import {
  Bell,
  CircleHelp,
  DollarSign,
  Globe,
  Layers,
  Link2,
  Megaphone,
  MessageCircle,
  ScanFace,
  Wallet2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSettingsItems } from '../model/useSettingsItems'
import { AppVersion } from './AppVersion'

function Row({ icon, color, children, value, onClick }: {
  icon: ReactNode
  color: SettingsIconColor
  children: ReactNode
  value?: string
  onClick?: () => void
}) {
  const before = <SettingsIcon color={color}>{icon}</SettingsIcon>
  // Without onClick the row is a static fact: the value, no chevron.
  if (!onClick)
    return <Cell before={before} after={<Text className="text-ds-text-secondary">{value}</Text>}>{children}</Cell>
  return (
    <NavCell Component="button" type="button" className="w-full text-left" before={before} value={value} onClick={onClick}>
      {children}
    </NavCell>
  )
}

/**
 * More tab, Walt pattern 2 (ref-38): no page title, "General settings" first,
 * then wallets and tools, support, and the legal links in accent with the
 * version in the footer. Each row pushes its own page (language, notifications,
 * passcode, wallet settings); the danger zone lives on the wallet page.
 */
export function AppSettingsItems({ children }: { children?: ReactNode }) {
  const settings = useSettingsItems()
  const notifications = useNotificationsPrompt()
  // A connected wallet has no passcode, phrase or in-app key (spec 007).
  const external = isExternalWallet(useWallet())
  const { t } = useTranslation()
  const activeName = useWalletStore(s => s.addresses[s.activeIndex]?.name)
  const langCode = t('shared.lang.code') as keyof typeof supportedLanguages
  const onOff = (on: boolean) => on ? t('more.value.on', 'On') : t('more.value.off', 'Off')
  const go = (to: string) => () => navigateForward(to)
  const link = (url: string | undefined) => url ? () => openExternalLink(url) : undefined

  const support = [
    LINKS.support && <Row key="support" color="orange" icon={<MessageCircle />} onClick={link(LINKS.support)}>{t('more.support.contact', 'Contact support')}</Row>,
    LINKS.faq && <Row key="faq" color="teal" icon={<CircleHelp />} onClick={link(LINKS.faq)}>{t('more.support.faq', 'FAQ')}</Row>,
    LINKS.news && <Row key="news" color="yellow" icon={<Megaphone />} onClick={link(LINKS.news)}>{t('more.support.news', 'News channel')}</Row>,
  ].filter(Boolean)
  const legal = [
    LINKS.terms && (
      <Cell key="terms" Component="button" type="button" className="w-full text-left" onClick={link(LINKS.terms)}>
        <Text className="text-ds-link">{t('more.about.terms', 'Terms of use')}</Text>
      </Cell>
    ),
    LINKS.privacy && (
      <Cell key="privacy" Component="button" type="button" className="w-full text-left" onClick={link(LINKS.privacy)}>
        <Text className="text-ds-link">{t('more.about.privacy', 'Privacy policy')}</Text>
      </Cell>
    ),
  ].filter(Boolean)

  return (
    <>
      <InsetSection header={t('more.section.general', 'General settings')}>
        <Row color="red" icon={<Bell />} value={onOff(notifications.isOn)} onClick={go(ROUTES.SETTINGS_NOTIFICATIONS)}>
          {t('more.notifications.title', 'Notifications')}
        </Row>
        {external
          ? null
          : (
              <Row color="green" icon={<ScanFace />} value={onOff(!!settings.isBiometryEnabled)} onClick={go(ROUTES.SETTINGS_SECURITY)}>
                {t('more.security.title', 'Passcode & biometrics')}
              </Row>
            )}
        <Row color="purple" icon={<Globe />} value={supportedLanguages[langCode]} onClick={go(ROUTES.SETTINGS_LANGUAGE)}>
          {t('shared.lang.label', 'Language')}
        </Row>
        <Row color="gray" icon={<DollarSign />} value="USD">
          {t('more.currency', 'Currency')}
        </Row>
      </InsetSection>

      <InsetSection>
        {[
          <Row key="wallets" color="blue" icon={<Wallet2 />} value={activeName} onClick={go(ROUTES.SETTINGS_WALLET)}>
            {t('more.wallets.title', 'Wallets')}
          </Row>,
          // Batch signs N+1 txs with the in-app key: not for a connected wallet (spec 007).
          !external && (
            <Row key="batch" color="indigo" icon={<Layers />} onClick={go(ROUTES.BATCH)}>
              {t('more.payroll', 'Payroll and batch transfers')}
            </Row>
          ),
          !external && isFlagOn('paymentLinks') && (
            <Cell key="links" before={<SettingsIcon color="blue"><Link2 /></SettingsIcon>} after={<Caption level="1" className="text-ds-text-secondary">{t('hub.soon', 'Soon')}</Caption>}>
              {t('more.paymentLinks', 'Payment links')}
            </Cell>
          ),
        ].filter(Boolean)}
      </InsetSection>

      {children}

      {support.length > 0 && <InsetSection>{support}</InsetSection>}
      <InsetSection footer={<AppVersion />}>
        {legal.length > 0 ? legal : null}
      </InsetSection>
    </>
  )
}
