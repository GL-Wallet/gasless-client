import { getPasscode } from '@/kernel/auth'
import { loadTron, tronNow } from '@/kernel/tron/lazy'
import { getWallet } from './store'
import { isMnemonicWallet } from './types'

/**
 * Key of the active wallet. `null` when locked, when the wallet is a connected
 * (external) one, or when the Tron kernel is not resident yet.
 *
 * TronWeb is 860 KB (223 KB gz) and nothing on the unlock path needs it, so the
 * kernel loads on demand (`kernel/tron/lazy`). Callers that need the key for
 * real work `await` [`getPrivateKeyAsync`], which loads the kernel first; the
 * synchronous form is only for render paths that already run after unlock.
 */
export function getPrivateKey() {
  const wallet = getWallet()
  const passcode = getPasscode()

  if (!passcode || !isMnemonicWallet(wallet))
    return null

  const tron = tronNow()
  if (!tron)
    return null

  return tron.decryptAndGetWallet(wallet.encryptedMnemonic, passcode).privateKey
}

/** The same key, loading the Tron kernel when it is not resident yet. */
export async function getPrivateKeyAsync() {
  if (!getPrivateKey())
    await loadTron()
  return getPrivateKey()
}

export function getPrivateKeyFromPasscodeNow(
  encryptedMnemonic: string | undefined,
  passcode: string,
) {
  if (!encryptedMnemonic)
    throw new Error('This wallet has no recovery phrase in the app')
  try {
    const walletData = tronNow()?.decryptAndGetWallet(encryptedMnemonic, passcode)
    if (!walletData)
      throw new Error('Tron kernel not loaded')
    return walletData.privateKey
  }
  catch (error) {
    // Name only: never log anything derived from the phrase or the passcode.
    console.error('Error decrypting wallet:', (error as Error | null)?.name ?? 'Error')
    throw new Error('Failed to get private key')
  }
}

/** The key of a phrase encrypted with `passcode`, loading the Tron kernel if needed. */
export async function getPrivateKeyFromPasscode(
  encryptedMnemonic: string | undefined,
  passcode: string,
) {
  await loadTron()
  return getPrivateKeyFromPasscodeNow(encryptedMnemonic, passcode)
}
