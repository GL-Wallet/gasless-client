import { tronService } from '@/kernel/tron'
import { decrypt } from '@/shared/lib/crypto-js'
import { stripPrivateKeyPrefix } from '@/shared/utils/normalizePrivateKey'

export function decryptAndGetWallet(
  encryptedMnemonic: string,
  passcode: string,
) {
  try {
    const { address, privateKey } = tronService.restoreWallet(
      decrypt(encryptedMnemonic, passcode),
    )
    return { address, privateKey: stripPrivateKeyPrefix(privateKey) }
  }
  catch (error) {
    // Name only: a key-derivation error may quote its input (the phrase).
    console.error('Error decrypting mnemonic or generating wallet:', (error as Error | null)?.name ?? 'Error')
    throw error
  }
}
