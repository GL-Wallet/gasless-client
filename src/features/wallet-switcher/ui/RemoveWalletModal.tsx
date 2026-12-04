import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, useWalletStore } from '@/entities/wallet'
import { walletKindLabel } from '@/features/wallet-connect/model/wallets'
import { useWalletSetupEntry } from '@/features/wallet-setup/model/setupStatus'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { ModalHeader, SHEET_OVERLAY } from '@/shared/ui/modal-header'
import { InlineStatus } from '@/shared/ui/status'
import { Button, Modal, Subheadline } from '@telegram-apps/telegram-ui'
import { useTranslation } from 'react-i18next'

/**
 * Confirm before a wallet leaves the list (spec 015).
 * - Connected wallet: "Disconnect"; the funds stay in the wallet app.
 * - In-app wallet: "Remove"; only its recovery phrase brings it back. When the
 *   phrase was never backed up, the first action is "Back up first".
 */
export function RemoveWalletModal({ wallet, onClose, onConfirm }: {
  wallet: Wallet | undefined
  onClose: () => void
  onConfirm: (wallet: Wallet) => void
}) {
  const { t } = useTranslation()
  const { entry } = useWalletSetupEntry(wallet?.address)
  const external = isExternalWallet(wallet)
  const backupPending = !external && entry?.backup === 'pending'
  const name = wallet?.name ?? ''

  const backUpFirst = () => {
    if (!wallet)
      return
    const store = useWalletStore.getState()
    const index = store.addresses.findIndex(w => w.address === wallet.address && w.kind === wallet.kind)
    // The backup screens work on the active wallet.
    if (index >= 0)
      store.setActiveWallet(index)
    onClose()
    navigateForward(`${ROUTES.SEED_PHRASE}?from=home`)
  }

  return (
    <Modal
      className="ds-aa !bg-ds-bg"
      overlayComponent={SHEET_OVERLAY}
      nested
      open={!!wallet}
      onOpenChange={open => !open && onClose()}
      header={(
        <ModalHeader titleOnAndroid close>
          {external
            ? t('ownWallet.disconnect.confirmTitle', { name, defaultValue: 'Disconnect {{name}}?' })
            : t('setting.remove.confirmTitle', { name, defaultValue: 'Remove {{name}}?' })}
        </ModalHeader>
      )}
    >
      <div className="flex flex-col gap-3 px-4 pb-[calc(var(--ds-safe-bottom)+16px)] pt-2" data-testid="remove-wallet-modal">
        <Subheadline level="1" Component="p" className="text-ds-text">
          {external
            ? t('ownWallet.disconnect.confirmTextIn', { wallet: wallet ? walletKindLabel(wallet) : '', defaultValue: 'Nothing moves. Your funds stay in {{wallet}}, and you can connect it again later.' })
            : t('setting.remove.confirmText', 'Without its recovery phrase this wallet and its funds cannot be restored. Make sure you have backed it up.')}
        </Subheadline>
        {backupPending && (
          <InlineStatus tone="warning">
            {t('ownWallet.switcher.backupPending', 'You have not saved this wallet\'s recovery phrase yet.')}
          </InlineStatus>
        )}
        {backupPending && (
          <Button mode="filled" size="l" stretched onClick={backUpFirst}>
            {t('ownWallet.switcher.backupFirst', 'Back up first')}
          </Button>
        )}
        <Button
          mode={backupPending ? 'bezeled' : 'filled'}
          size="l"
          stretched
          className={backupPending ? '!text-ds-danger' : '!bg-ds-danger-solid !text-white'}
          onClick={() => wallet && onConfirm(wallet)}
          data-testid="remove-wallet-confirm"
        >
          {external
            ? t('ownWallet.disconnect.confirmButton', 'Disconnect')
            : backupPending
              ? t('ownWallet.switcher.removeAnyway', 'Remove anyway')
              : t('setting.remove.confirmButton', 'Remove wallet')}
        </Button>
        <Button mode="gray" size="l" stretched onClick={onClose}>
          {t('setting.signOut.modal.button.cancel', 'Cancel')}
        </Button>
      </div>
    </Modal>
  )
}
