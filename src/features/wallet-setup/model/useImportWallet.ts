import { useState } from 'react'
import toast from 'react-hot-toast'
import { navigate } from 'wouter/use-browser-location'

import { encryptVerified, isMnemonicWallet, planRestoreWithPhrase, tryDecrypt, useWalletStore } from '@/entities/wallet'
import { isAuthCancelled, useAuth } from '@/kernel/auth'
import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import i18n from '@/shared/lib/i18n'
import { checkPasscodeForNewWallet, toastAddWalletError } from './app-passcode'

export type ImportResult = 'added' | 'existing' | 'restored' | 'failed'

/**
 * Adds the wallet of `seedPhrase`, encrypted with the app passcode (verified
 * first). Already in the app: never a second entry and never a blob replaced,
 * except a wallet locked with a previous passcode, which is re-encrypted with
 * the current one (its old blob kept). Throws with nothing written on failure.
 */
export async function importWithPasscode(seedPhrase: string, entered: string | null | undefined): Promise<ImportResult> {
  const wallet = tronService.restoreWallet(seedPhrase)
  if (!wallet || !wallet.mnemonic?.phrase) {
    console.error('Failed to import wallet: Missing required data.')
    return 'failed'
  }

  const store = useWalletStore.getState()
  const phrase = wallet.mnemonic.phrase
  const { address, publicKey } = wallet

  const index = store.addresses.findIndex(w => isMnemonicWallet(w) && w.address === address)
  // Restoring a wallet that is here: the hash check is enough (every other
  // wallet may be locked too). A new wallet: hash + an existing wallet opens.
  const passcode = checkPasscodeForNewWallet(entered, index >= 0 ? [] : store.addresses)
  if (index >= 0) {
    const existing = store.addresses[index]
    let result: ImportResult = 'existing'
    if (isMnemonicWallet(existing) && tryDecrypt(existing.encryptedMnemonic, passcode) === null) {
      await store.rekeyWallets([await planRestoreWithPhrase(existing, phrase, passcode)])
      result = 'restored'
    }
    useWalletStore.getState().setActiveWallet(index)
    return result
  }

  const encryptedMnemonic = encryptVerified(phrase, passcode)
  await store.addNewWallet({ address, publicKey, path: undefined, encryptedMnemonic })
  return 'added'
}

export function useImportWallet() {
  const { authenticate, passcode } = useAuth()
  const [isLoading, setIsLoading] = useState(false)

  const importWallet = async (seedPhrase: string): Promise<ImportResult> => {
    try {
      setIsLoading(true)
      // The unlocked session passcode, else the unlock screen (never setup).
      const entered = passcode || await authenticate({ actionType: 'request' })
      const result = await importWithPasscode(seedPhrase, entered)
      if (result === 'restored')
        toast.success(i18n.t('wallet.vault.restored', 'Wallet unlocked with your current passcode.'))
      else if (result === 'existing')
        toast(i18n.t('wallet.vault.alreadyHere', 'This wallet is already in the app.'))
      return result
    }
    catch (error) {
      // Back on the passcode screen: the phrase form is back, nothing was saved.
      if (isAuthCancelled(error))
        return 'failed'
      toastAddWalletError(error)
      navigate(ROUTES.HOME)
      return 'failed'
    }
    finally {
      setIsLoading(false)
    }
  }

  return {
    isLoading,
    importWallet,
  }
}
