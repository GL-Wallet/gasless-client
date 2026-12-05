import { List } from '@telegram-apps/telegram-ui'
import { AddToHomeCard } from '@/features/add-to-home'
import { AppSettingsItems, ProfileHeader } from '@/features/app-settings'
import { SocialSettingsSection } from '@/features/social/ui/FindByUsername'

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
      <AddToHomeCard />
      <AppSettingsItems>
        <SocialSettingsSection />
      </AppSettingsItems>
    </List>
  )
}
