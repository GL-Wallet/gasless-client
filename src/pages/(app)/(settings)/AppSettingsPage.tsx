import { AddToHomeCard } from '@/features/add-to-home'
import { AppSettingsItems, ProfileHeader, QuickTiles } from '@/features/app-settings'
import { SocialSettingsSection } from '@/features/social/ui/FindByUsername'
import { TabBar } from '@/widgets/tab-bar'
import { List } from '@telegram-apps/telegram-ui'

/**
 * More tab (spec 014, Walt pattern 2 / ref-37/38): the profile header on its
 * glow, then grouped inset sections with coloured icons and values. Each row
 * opens its own page; the remove-wallet danger zone sits on each wallet's page.
 * The sections rise in one after another on first paint.
 */
export function AppSettingsPage() {
  return (
    <List className="walt-page ml-more walt-stagger flex w-full flex-col">
      <ProfileHeader />
      <QuickTiles />
      <AddToHomeCard />
      <AppSettingsItems>
        <SocialSettingsSection />
      </AppSettingsItems>
      <TabBar />
    </List>
  )
}
