import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, isMnemonicWallet, lockedWalletAddresses, useWalletStore } from '@/entities/wallet'
import { getPasscode } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { hapticImpact } from '@/shared/lib/telegram'
import { useCallback } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

/** How long Undo stays on screen after a removal. */
export const UNDO_MS = 6000

/**
 * Removes a wallet after the user confirmed it, then offers Undo for a few
 * seconds (spec 015: wallets are never lost by a slip). Undo puts the very
 * same entry back (for an in-app wallet: its encrypted phrase) at its place.
 * A connected wallet's WalletConnect session ends at once; after Undo the next
 * send asks to reconnect.
 */
export function useRemoveWallet() {
  const { t } = useTranslation()

  return useCallback(async (wallet: Wallet) => {
    const store = useWalletStore.getState()
    const index = store.addresses.findIndex(w => w.address === wallet.address && w.kind === wallet.kind)
    if (index < 0)
      return
    // A wallet locked with a previous passcode can't be backed up yet: never
    // removed until it is unlocked (its blob may be the only copy).
    const session = getPasscode()
    if (isMnemonicWallet(wallet) && (!session || lockedWalletAddresses([wallet], session).length)) {
      toast.error(t('wallet.vault.locked.cantRemove', 'Unlock this wallet first: it can’t be removed while it’s locked.'))
      return
    }
    const wasActive = index === store.activeIndex
    const external = isExternalWallet(wallet)
    hapticImpact('heavy')
    await store.removeWallet(index)
    track('wallet_removed', { wallet_type: wallet.kind })

    const message = external
      ? t('ownWallet.switcher.disconnected', { name: wallet.name, defaultValue: '{{name}} disconnected' })
      : t('ownWallet.switcher.removed', { name: wallet.name, defaultValue: '{{name}} removed' })

    toast(tt => (
      <span className="flex items-center gap-3">
        <span className="min-w-0 truncate">{message}</span>
        <button
          type="button"
          className="-my-2 -mr-2 min-h-11 shrink-0 rounded-full px-3 font-semibold text-ds-link outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
          onClick={() => {
            useWalletStore.getState().restoreWallet(wallet, index, wasActive)
            // Undo after removing the last wallet: leave the setup screen again.
            if (window.location.pathname === ROUTES.WALLET_SETUP)
              navigate(ROUTES.HOME)
            track('wallet_remove_undone', { wallet_type: wallet.kind })
            toast.dismiss(tt.id)
          }}
        >
          {t('ownWallet.switcher.undo', 'Undo')}
        </button>
      </span>
    ), { duration: UNDO_MS, id: `remove-${wallet.kind}-${wallet.address}` })
  }, [t])
}
