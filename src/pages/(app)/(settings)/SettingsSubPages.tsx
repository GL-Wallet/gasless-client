import type { ReactNode } from 'react'
import { LanguageSettings, NotificationsSettings, SecuritySettings } from '@/features/app-settings'
import { WalletSettings } from '@/features/wallet-switcher'
import { List } from '@telegram-apps/telegram-ui'

/**
 * More sub-pages (Walt pattern 2, ref-42/43): pushed pages under Telegram's own
 * header and BackButton, no in-page title; the first section header names the page.
 */
function SettingsPage({ children }: { children: ReactNode }) {
  return <List className="flex w-full flex-col !bg-transparent !p-0 pt-2">{children}</List>
}

export function LanguagePage() {
  return <SettingsPage><LanguageSettings /></SettingsPage>
}

export function NotificationsPage() {
  return <SettingsPage><NotificationsSettings /></SettingsPage>
}

export function SecurityPage() {
  return <SettingsPage><SecuritySettings /></SettingsPage>
}

export function WalletSettingsPage() {
  return <SettingsPage><WalletSettings /></SettingsPage>
}
