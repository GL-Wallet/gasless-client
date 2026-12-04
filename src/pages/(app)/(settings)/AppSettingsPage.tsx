import { useWallet, useWalletStore } from '@/entities/wallet'
import { AppSettingsItems, AppVersion } from '@/features/app-settings'
import { SocialSettingsSection } from '@/features/social/ui/FindByUsername'
import { ROUTES } from '@/shared/constants/routes'
import { hapticImpact } from '@/shared/lib/telegram'
import { ModalHeader } from '@/shared/ui/modal-header'
import { TabBar } from '@/widgets/tab-bar'
import { Button, ButtonCell, List, Modal, Section } from '@telegram-apps/telegram-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/**
 * Settings (spec 005): grouped Sections; the destructive action sits alone in
 * the last Section and needs a confirm Modal.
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
    <List className="w-full !bg-transparent !p-0 [&>section]:!m-0 flex flex-col gap-5">
      <AppSettingsItems />
      <SocialSettingsSection />

      <Section
        footer={<Section.Footer><span className="text-ds-text-secondary">{t('setting.remove.footer', 'Removes this wallet from this device only. You can restore it later with its recovery phrase.')}</span></Section.Footer>}
      >
        <ButtonCell mode="destructive" onClick={() => setConfirmOpen(true)}>
          {t('setting.remove.button', { defaultValue: 'Remove {{name}}', name: wallet.name })}
        </ButtonCell>
      </Section>

      <AppVersion />

      <Modal
        className="!bg-ds-bg"
        open={confirmOpen}
        onOpenChange={open => !removing && setConfirmOpen(open)}
        header={<ModalHeader>{t('setting.remove.confirmTitle', { defaultValue: 'Remove {{name}}?', name: wallet.name })}</ModalHeader>}
      >
        <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2">
          <p className="text-subhead text-ds-text">
            {t('setting.remove.confirmText', 'Without its recovery phrase this wallet and its funds cannot be restored. Make sure you have backed it up.')}
          </p>
          <Button
            mode="filled"
            size="l"
            stretched
            loading={removing}
            className="!bg-ds-danger-solid !text-white"
            onClick={handleRemoveWallet}
          >
            {t('setting.remove.confirmButton', 'Remove wallet')}
          </Button>
          <Button mode="gray" size="l" stretched disabled={removing} onClick={() => setConfirmOpen(false)}>
            {t('setting.signOut.modal.button.cancel')}
          </Button>
        </div>
      </Modal>
      <TabBar />
    </List>
  )
}
