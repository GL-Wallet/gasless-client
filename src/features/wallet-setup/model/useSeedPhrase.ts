import { isMnemonicWallet, useWallet } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { decrypt } from '@/shared/lib/crypto-js'

export function useSeedPhrase() {
  const wallet = useWallet()
  const { passcode } = useAuth()

  // A connected (external) wallet has no phrase in the app.
  if (!passcode || !isMnemonicWallet(wallet)) {
    return null
  }

  const seedPhrase = decrypt(wallet.encryptedMnemonic, passcode).split(' ')

  return seedPhrase
}
