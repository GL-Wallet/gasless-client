import type { Wallet } from '@/entities/wallet'
import { useState } from 'react'
import { navigate } from 'wouter/use-browser-location'
import { encryptVerified, useWalletStore } from '@/entities/wallet'

import { tronService } from '@/kernel/tron'
import { ROUTES } from '@/shared/constants/routes'
import { checkPasscodeForNewWallet, toastAddWalletError } from './app-passcode'

/**
 * Creates a wallet encrypted with the app passcode. The passcode is verified
 * (hash + an existing wallet opens) and the new blob round-tripped before the
 * wallet is added; any failure throws with nothing written.
 */
export async function addCreatedWallet(data: Partial<Wallet> & { passcode: string }): Promise<boolean> {
  const passcode = checkPasscodeForNewWallet(data.passcode, useWalletStore.getState().addresses)

  // The dev chain's fixed mnemonic already derived one wallet: never add it twice.
  const wallet = tronService.createWallet(useWalletStore.getState().addresses.map(w => w.address))
  if (!wallet || !wallet.mnemonic?.phrase) {
    console.error('Failed to create wallet: Missing required data.')
    return false
  }

  const { address, publicKey, path, mnemonic } = wallet
  const encryptedMnemonic = encryptVerified(mnemonic.phrase, passcode)

  // Never spread the passcode into the stored wallet.
  const { passcode: _passcode, encryptedMnemonic: _ignored, ...details } = data
  await useWalletStore.getState().addNewWallet({
    address,
    publicKey,
    path: path ?? undefined,
    ...details,
    encryptedMnemonic,
  })
  return true
}

export function useCreateWallet() {
  const [isLoading, setIsLoading] = useState(false)

  const createWallet = async (data: Partial<Wallet> & { passcode: string }) => {
    try {
      setIsLoading(true)
      await addCreatedWallet(data)
    }
    catch (error) {
      toastAddWalletError(error)
      navigate(ROUTES.HOME)
    }
    finally {
      setIsLoading(false)
    }
  }

  return { isLoading, createWallet }
}
