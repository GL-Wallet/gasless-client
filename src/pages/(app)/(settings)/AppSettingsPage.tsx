import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { AddToHomeCard } from '@/features/add-to-home'
import { AppSettingsItems, AppVersion } from '@/features/app-settings'
import { SocialSettingsSection } from '@/features/social/ui/FindByUsername'
import { ROUTES } from '@/shared/constants/routes'
import { hapticImpact } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { TabBar } from '@/widgets/tab-bar'
import { Button, ButtonCell, Caption, LargeTitle, List, Modal, Section, Subheadline } from '@telegram-apps/telegram-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/**
 * More tab (spec 014; settings folded in): grouped Sections with values on the
 * right. The destructive action sits alone in the last Section and needs a
 * confirm Modal; the app version closes the page.
 */
export function AppSettingsPage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)

  const { activeIndex, removeWallet } = useWalletStore(store => ({
    activeIndex: store.activeIndex,
    removeWallet: store.removeWallet,
  }))

  // A connected wallet is disconnected, not removed: its funds stay in the wallet app (spec 007).
  const external = isExternalWallet(wallet)

  const handleRemoveWallet = async () => {
    hapticImpact('heavy')
    setRemoving(true)
    try {
      await removeWallet(activeIndex)
      setConfirmOpen(false)
      navigate(ROUTES.HOME)
    }
    finally {
      setRemoving(false)
    }
  }

  return (
    <List className="flex w-full flex-col gap-6 !bg-transparent !p-0 [&>section]:!m-0">
      <LargeTitle weight="1" Component="h1" className="pt-2 text-ds-text">{t('tabs.more', 'More')}</LargeTitle>
      <AddToHomeCard />
      <AppSettingsItems />
      <SocialSettingsSection />

      <Section
        footer={(
          <Section.Footer>
            <Caption level="1" className="block text-ds-text-secondary">
              {external
                ? t('ownWallet.disconnect.footer', { defaultValue: 'Gasless forgets this address. Your funds stay in {{wallet}}; connect it again at any time.', wallet: wallet.name })
                : t('setting.remove.footer', 'Removes this wallet from this device only. You can restore it later with its recovery phrase.')}
            </Caption>
          </Section.Footer>
        )}
      >
        <ButtonCell mode="destructive" onClick={() => setConfirmOpen(true)}>
          {external
            ? t('ownWallet.disconnect.button', { defaultValue: 'Disconnect {{name}}', name: wallet.name })
            : t('setting.remove.button', { defaultValue: 'Remove {{name}}', name: wallet.name })}
        </ButtonCell>
      </Section>

      <AppVersion />

      <Modal
        className="!bg-ds-bg"
        open={confirmOpen}
        onOpenChange={open => !removing && setConfirmOpen(open)}
        header={(
          <ModalHeader>
            {external
              ? t('ownWallet.disconnect.confirmTitle', { defaultValue: 'Disconnect {{name}}?', name: wallet.name })
              : t('setting.remove.confirmTitle', { defaultValue: 'Remove {{name}}?', name: wallet.name })}
          </ModalHeader>
        )}
      >
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2">
          <Subheadline level="1" Component="p" className="text-ds-text">
            {external
              ? t('ownWallet.disconnect.confirmText', 'Nothing moves. Your funds stay in your wallet app, and you can connect it again later.')
              : t('setting.remove.confirmText', 'Without its recovery phrase this wallet and its funds cannot be restored. Make sure you have backed it up.')}
          </Subheadline>
          <Button
            mode="filled"
            size="l"
            stretched
            loading={removing}
            className="!bg-ds-danger-solid !text-white"
            onClick={handleRemoveWallet}
          >
            {external
              ? t('ownWallet.disconnect.confirmButton', 'Disconnect')
              : t('setting.remove.confirmButton', 'Remove wallet')}
          </Button>
          <Button mode="gray" size="l" stretched disabled={removing} onClick={() => setConfirmOpen(false)}>
            {t('setting.signOut.modal.button.cancel', 'Cancel')}
          </Button>
        </div>
      </Modal>
      <TabBar />
    </List>
  )
}
