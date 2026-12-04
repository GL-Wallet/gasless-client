import type { ReactNode } from 'react'
import { CurrencySettings, LanguageSettings, NotificationsSettings, SecuritySettings } from '@/features/app-settings'
import { WalletDetail, WalletsManagement } from '@/features/wallet-switcher'
import { List } from '@telegram-apps/telegram-ui'
import { useParams } from 'wouter'

/**
 * More sub-pages (Walt pattern 2, ref-42/43): pushed pages under Telegram's own
 * header and BackButton. A page opens with its sticker hero or names itself in
 * the first section header; sections rise in one after another.
 */
function SettingsPage({ children }: { children: ReactNode }) {
  return <List className="walt-page walt-stagger flex w-full flex-col pb-6">{children}</List>
}

export function LanguagePage() {
  return <SettingsPage><LanguageSettings /></SettingsPage>
}

export function CurrencyPage() {
  return <SettingsPage><CurrencySettings /></SettingsPage>
}

export function NotificationsPage() {
  return <SettingsPage><NotificationsSettings /></SettingsPage>
}

export function SecurityPage() {
  return <SettingsPage><SecuritySettings /></SettingsPage>
}

/** More ▸ Wallets: every wallet, then add / import / connect. */
export function WalletSettingsPage() {
  return <SettingsPage><WalletsManagement /></SettingsPage>
}

/** More ▸ Wallets ▸ one wallet: rename, make active, backups, and the remove card. */
export function WalletDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  return <SettingsPage><WalletDetail id={decodeURIComponent(id)} /></SettingsPage>
}
