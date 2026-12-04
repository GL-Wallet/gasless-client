import { AddToHomeCard } from '@/features/add-to-home'
import { AppSettingsItems } from '@/features/app-settings'
import { SocialSettingsSection } from '@/features/social/ui/FindByUsername'
import { TabBar } from '@/widgets/tab-bar'
import { List } from '@telegram-apps/telegram-ui'

/**
 * More tab (spec 014, Walt pattern 2 / ref-38): grouped inset sections with
 * coloured icons and values, no page title. Each row opens its own page; the
 * remove-wallet danger zone sits on More ▸ Wallets, not here.
 */
export function AppSettingsPage() {
  return (
    <List className="flex w-full flex-col !bg-transparent !p-0 pt-2">
      <AddToHomeCard />
      <AppSettingsItems>
        <SocialSettingsSection />
      </AppSettingsItems>
      <TabBar />
    </List>
  )
}
