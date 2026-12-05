import type { AuthParams } from '@/kernel/auth'
import type { Signer } from '@/kernel/signer'
import { useCallback } from 'react'
import { getPrivateKeyFromPasscode, isMnemonicWallet, useWallet } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { createMnemonicSigner, getExternalSigner, isExternalKind, SignerError } from '@/kernel/signer'

/**
 * The signer for the active wallet.
 * - In-app wallet: asks for the passcode (as before), then signs locally.
 * - Connected wallet: restores the connection and checks it is still on the
 *   same address; throws SignerError WALLET_NOT_CONNECTED when the user must
 *   reconnect. No passcode: there is nothing in the app to unlock.
 */
export function useObtainSigner() {
  const { authenticate } = useAuth()
  const wallet = useWallet()

  return useCallback(async (authParams?: AuthParams): Promise<Signer> => {
    if (isMnemonicWallet(wallet)) {
      const passcode = await authenticate(authParams)
      return createMnemonicSigner(await getPrivateKeyFromPasscode(wallet.encryptedMnemonic, passcode))
    }
    if (!wallet || !isExternalKind(wallet.kind))
      throw new SignerError('WALLET_NOT_CONNECTED', 'No wallet')
    return getExternalSigner(wallet.kind, wallet.address)
  }, [authenticate, wallet])
}
