import type { ReactNode } from 'react'
import type { SettingsIconTone } from './SettingsIcon'
import { useWalletStore } from '@/entities/wallet'
import { useNotificationsPrompt } from '@/features/notifications'
import { useAuth } from '@/kernel/auth'
import { isFlagOn } from '@/shared/config/flags'
import { LINKS } from '@/shared/config/links'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, hapticSelection, openExternalLink } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { truncateString } from '@/shared/utils/truncateString'
import { Avatar, ButtonCell, Caption, Cell, Modal, Navigation, Section, Subheadline, Switch } from '@telegram-apps/telegram-ui'
import {
  AtSign,
  Bell,
  Check,
  CircleHelp,
  DollarSign,
  FileKey2,
  KeyRound,
  Layers,
  Link2,
  Megaphone,
  MessageCircle,
  Moon,
  ScanFace,
  Wallet2,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettingsItems } from '../model/useSettingsItems'
import { LanguageDrawer } from './LanguageDrawer'
import { SettingsIcon } from './SettingsIcon'

function header(text: string) {
  return <Section.Header className="[&_*]:!normal-case">{text}</Section.Header>
}

function footer(text: string) {
  return <Section.Footer><Caption level="1" className="block text-ds-text-secondary">{text}</Caption></Section.Footer>
}

/** Current value + chevron, Walt style ("English ›"). */
function Value({ children, chevron = true }: { children?: ReactNode, chevron?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-1 text-ds-text-secondary">
      {children !== undefined && <span className="max-w-[9rem] truncate">{children}</span>}
      {chevron && <Navigation />}
    </span>
  )
}

function SoonBadge() {
  const { t } = useTranslation()
  return <Caption level="1" className="text-ds-text-secondary">{t('hub.soon', 'Soon')}</Caption>
}

interface RowProps {
  icon: ReactNode
  tone: SettingsIconTone
  children: ReactNode
  value?: ReactNode
  onClick?: () => void
  soon?: boolean
}

/** One More row: coloured tile, label, current value. Without onClick it is a static fact (no chevron). */
function Row({ icon, tone, children, value, onClick, soon }: RowProps) {
  const before = <SettingsIcon tone={tone}>{icon}</SettingsIcon>
  if (soon) {
    return <Cell multiline before={before} after={<SoonBadge />}>{children}</Cell>
  }
  if (!onClick)
    return <Cell multiline before={before} after={<Value chevron={false}>{value}</Value>}>{children}</Cell>
  return (
    <Cell
      Component="button"
      type="button"
      className="w-full text-left"
      multiline
      before={before}
      after={<Value>{value}</Value>}
      onClick={onClick}
    >
      {children}
    </Cell>
  )
}

function useSheet() {
  const [open, setOpen] = useState(false)
  return {
    open,
    show: () => {
      hapticImpact('light')
      setOpen(true)
    },
    hide: () => setOpen(false),
    setOpen,
  }
}

const sheetBody = 'flex flex-col gap-4 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] [&>section]:!m-0'

/** Wallets on this device: switch, rename, add. */
function WalletsSheet({ sheet }: { sheet: ReturnType<typeof useSheet> }) {
  const { t } = useTranslation()
  const { wallets, activeIndex, setActiveWallet } = useWalletStore(s => ({
    wallets: s.addresses,
    activeIndex: s.activeIndex,
    setActiveWallet: s.setActiveWallet,
  }))
  const active = wallets[activeIndex]
  const go = (path: string) => {
    sheet.hide()
    navigateForward(path)
  }
  return (
    <Modal className="!bg-ds-bg" open={sheet.open} onOpenChange={sheet.setOpen} header={<ModalHeader>{t('more.wallets.title', 'Wallets')}</ModalHeader>}>
      <div className={sheetBody}>
        <Section>
          {wallets.map((w, idx) => (
            <Cell
              key={w.address || idx}
              Component="button"
              type="button"
              className="w-full text-left"
              aria-pressed={idx === activeIndex}
              before={<Avatar size={40} acronym={(w.name || '?').slice(0, 1).toUpperCase()} />}
              subtitle={<span className="tabular text-ds-text-secondary">{truncateString(w.address, 8)}</span>}
              after={idx === activeIndex ? <Check className="size-5 text-ds-link" aria-hidden /> : null}
              onClick={() => {
                if (idx !== activeIndex) {
                  hapticSelection()
                  setActiveWallet(idx)
                }
                sheet.hide()
              }}
            >
              {w.name}
            </Cell>
          ))}
        </Section>
        <Section>
          {[
            active && (
              <ButtonCell key="rename" onClick={() => go(ROUTES.WALLET_UPDATE)}>
                {t('more.wallets.rename', { defaultValue: 'Rename {{name}}', name: active.name })}
              </ButtonCell>
            ),
            <ButtonCell key="create" onClick={() => go(ROUTES.WALLET_CUSTOMIZATION)}>
              {t('more.wallets.create', 'Create a new wallet')}
            </ButtonCell>,
            <ButtonCell key="import" onClick={() => go(ROUTES.WALLET_IMPORT)}>
              {t('more.wallets.import', 'Import a wallet')}
            </ButtonCell>,
          ].filter(Boolean)}
        </Section>
      </div>
    </Modal>
  )
}

/** Incoming-USDT alerts from the bot: state and the opt-in (same flow as the prompt card). */
function NotificationsSheet({ sheet, notifications }: { sheet: ReturnType<typeof useSheet>, notifications: ReturnType<typeof useNotificationsPrompt> }) {
  const { t } = useTranslation()
  const { isOn, canEnable, status, enable } = notifications
  const busy = status === 'requesting'
  return (
    <Modal className="!bg-ds-bg" open={sheet.open} onOpenChange={sheet.setOpen} header={<ModalHeader>{t('more.notifications.title', 'Notifications')}</ModalHeader>}>
      <div className={sheetBody}>
        <Section footer={footer(t('more.notifications.footer', 'The bot sends these messages in your Telegram chat with Gasless.'))}>
          <Cell
            Component="label"
            multiline
            before={<SettingsIcon tone="green"><Bell /></SettingsIcon>}
            subtitle={<span className="text-ds-text-secondary">{t('more.notifications.incomingText', 'A message when USDT arrives and when a transfer finishes')}</span>}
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
        </Section>
        {status === 'error' && (
          <Subheadline level="1" Component="p" role="alert" className="text-ds-danger">{t('notifications.prompt.error', 'Could not turn on notifications. Try again.')}</Subheadline>
        )}
        {!isOn && !canEnable && (
          <Subheadline level="1" Component="p" className="px-4 text-ds-text-secondary">{t('more.notifications.unsupported', 'Open Gasless in the Telegram app to turn them on.')}</Subheadline>
        )}
      </div>
    </Modal>
  )
}

/** Passcode and biometrics: the unlock switch (same handler as before) and change passcode. */
function SecuritySheet({ sheet, settings }: { sheet: ReturnType<typeof useSheet>, settings: ReturnType<typeof useSettingsItems> }) {
  const { t } = useTranslation()
  const { isBiometryEnabled, isBiometryAvailable, handleSwitchBiometry } = settings
  return (
    <Modal className="!bg-ds-bg" open={sheet.open} onOpenChange={sheet.setOpen} header={<ModalHeader>{t('more.security.title', 'Passcode & biometrics')}</ModalHeader>}>
      <div className={sheetBody}>
        <Section
          footer={footer(isBiometryAvailable === false
            ? t('more.security.biometryUnavailable', 'Biometrics isn\'t available in this Telegram app or on this device.')
            : t('more.security.biometryFooter', 'Unlock Gasless with Face ID or your fingerprint instead of the passcode.'))}
        >
          <Cell
            Component="label"
            before={<SettingsIcon tone="green"><ScanFace /></SettingsIcon>}
            after={<Switch checked={isBiometryEnabled} disabled={isBiometryAvailable === false} onChange={e => handleSwitchBiometry(e.target.checked)} />}
          >
            {t('setting.useBiometrics', 'Use biometrics')}
          </Cell>
        </Section>
        <Section footer={footer(t('more.security.passcodeFooter', 'The passcode protects this wallet on this device. If you forget it, restore the wallet with its recovery phrase.'))}>
          <Cell
            Component="button"
            type="button"
            className="w-full text-left"
            before={<SettingsIcon tone="gray"><KeyRound /></SettingsIcon>}
            after={<Navigation />}
            onClick={() => {
              sheet.hide()
              navigateForward(ROUTES.PASSCODE_UPDATE)
            }}
          >
            {t('more.security.changePasscode', 'Change passcode')}
          </Cell>
        </Section>
      </div>
    </Modal>
  )
}

/**
 * More tab (spec 014, Walt ref-38/42): grouped inset Sections with coloured
 * tiles and the current value on the right. Settings now live here. Existing
 * behaviours are kept: language switch, biometrics switch, backups behind the
 * passcode, batch, rename (in Wallets); remove wallet stays on the page.
 */
export function AppSettingsItems() {
  const settings = useSettingsItems()
  const notifications = useNotificationsPrompt()
  const { authenticate } = useAuth()
  const { t } = useTranslation()
  const activeName = useWalletStore(s => s.addresses[s.activeIndex]?.name)
  const walletsSheet = useSheet()
  const notificationsSheet = useSheet()
  const securitySheet = useSheet()

  const link = (url: string | undefined) => url ? () => openExternalLink(url) : undefined
  const support = [
    LINKS.support && <Row key="support" tone="orange" icon={<MessageCircle />} onClick={link(LINKS.support)}>{t('more.support.contact', 'Contact support')}</Row>,
    LINKS.faq && <Row key="faq" tone="teal" icon={<CircleHelp />} onClick={link(LINKS.faq)}>{t('more.support.faq', 'FAQ')}</Row>,
    LINKS.news && <Row key="news" tone="yellow" icon={<Megaphone />} onClick={link(LINKS.news)}>{t('more.support.news', 'News channel')}</Row>,
  ].filter(Boolean)
  const legal = [
    LINKS.terms && (
      <Cell key="terms" Component="button" type="button" className="w-full text-left" onClick={link(LINKS.terms)}>
        <span className="text-ds-link-strong">{t('more.about.terms', 'Terms of use')}</span>
      </Cell>
    ),
    LINKS.privacy && (
      <Cell key="privacy" Component="button" type="button" className="w-full text-left" onClick={link(LINKS.privacy)}>
        <span className="text-ds-link-strong">{t('more.about.privacy', 'Privacy policy')}</span>
      </Cell>
    ),
  ].filter(Boolean)

  return (
    <>
      <Section header={header(t('more.section.wallet', 'Wallet'))}>
        {[
          <Row key="wallets" tone="blue" icon={<Wallet2 />} value={activeName} onClick={walletsSheet.show}>
            {t('more.wallets.title', 'Wallets')}
          </Row>,
          <Row key="notifications" tone="red" icon={<Bell />} value={notifications.isOn ? t('more.value.on', 'On') : t('more.value.off', 'Off')} onClick={notificationsSheet.show}>
            {t('more.notifications.title', 'Notifications')}
          </Row>,
          // The social branch owns this flow; until it merges the slot is a "Soon" row.
          isFlagOn('socialPayments') && (
            <Row key="username" tone="teal" icon={<AtSign />} soon>
              {t('more.username', 'Find me by username')}
            </Row>
          ),
        ].filter(Boolean)}
      </Section>

      <Section
        header={header(t('more.section.security', 'Security'))}
        footer={footer(t('setting.section.securityFooter', 'Anyone with your recovery phrase or private key controls your wallet. Never share them.'))}
      >
        <Row tone="green" icon={<ScanFace />} value={settings.isBiometryEnabled ? t('more.value.on', 'On') : t('more.value.off', 'Off')} onClick={securitySheet.show}>
          {t('more.security.title', 'Passcode & biometrics')}
        </Row>
        <Row tone="orange" icon={<FileKey2 />} onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_MNEMONIC })}>
          {t('setting.backupMnemonic', 'Back up recovery phrase')}
        </Row>
        <Row tone="gray" icon={<KeyRound />} onClick={() => authenticate({ redirectTo: ROUTES.BACKUP_PRIVATE_KEY })}>
          {t('setting.backupPrivateKey', 'Back up private key')}
        </Row>
      </Section>

      <Section header={header(t('more.section.preferences', 'Preferences'))}>
        <LanguageDrawer />
        <Row tone="gray" icon={<DollarSign />} value="USD">
          {t('more.currency', 'Currency')}
        </Row>
        <Row tone="indigo" icon={<Moon />} value={t('more.appearance.value', 'Same as Telegram')}>
          {t('more.appearance.title', 'Appearance')}
        </Row>
      </Section>

      <Section header={header(t('more.section.business', 'Business'))}>
        {[
          <Row key="batch" tone="indigo" icon={<Layers />} onClick={() => navigateForward(ROUTES.BATCH)}>
            {t('more.payroll', 'Payroll and batch transfers')}
          </Row>,
          isFlagOn('paymentLinks') && (
            <Row key="links" tone="blue" icon={<Link2 />} soon>
              {t('more.paymentLinks', 'Payment links')}
            </Row>
          ),
        ].filter(Boolean)}
      </Section>

      {support.length > 0 && <Section header={header(t('more.section.support', 'Support'))}>{support}</Section>}
      {legal.length > 0 && <Section>{legal}</Section>}

      <WalletsSheet sheet={walletsSheet} />
      <NotificationsSheet sheet={notificationsSheet} notifications={notifications} />
      <SecuritySheet sheet={securitySheet} settings={settings} />
    </>
  )
}
