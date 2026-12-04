import { getPasscode } from '@/kernel/auth'
import { decryptAndGetWallet } from '@/kernel/tron'
import { getWallet } from './store'
import { isMnemonicWallet } from './types'

/** Key of the active wallet. null when locked or when the wallet is a connected (external) one. */
export function getPrivateKey() {
  const wallet = getWallet()
  const passcode = getPasscode()

  if (!passcode || !isMnemonicWallet(wallet))
    return null

  return decryptAndGetWallet(wallet.encryptedMnemonic, passcode).privateKey
}

export function getPrivateKeyFromPasscode(
  encryptedMnemonic: string | undefined,
  passcode: string,
) {
  if (!encryptedMnemonic)
    throw new Error('This wallet has no recovery phrase in the app')
  try {
    const walletData = decryptAndGetWallet(encryptedMnemonic, passcode)
    return walletData.privateKey
  }
  catch (error) {
    console.error('Error decrypting wallet:', error)
    throw new Error('Failed to get private key')
  }
}
