import { secureStorage } from '@tma.js/sdk-react'
import { safeAsync } from './safe'

export type SecureStorageSupport = 'supported' | 'unsupported'

/**
 * SecureStorage (Bot API 9.0, iOS Keychain / Android Keystore) capability check.
 *
 * Detection only: nothing is stored there yet. See openspec/specs/native-sdk/spec.md
 * ("SecureStorage design note") for the plan to move the wallet key.
 *
 * The version check alone is not enough: Telegram Desktop and Web report a 9.x
 * version but answer `secure_storage_failed` with UNSUPPORTED. So this reads a
 * key that never exists; any answer except an error means the storage works.
 */
export async function detectSecureStorage(): Promise<SecureStorageSupport> {
  if (!secureStorage.getItem.isSupported())
    return 'unsupported'
  const result = await safeAsync('secureStorage probe', async () => {
    await secureStorage.getItem('gasless_probe')
    return true
  })
  return result ? 'supported' : 'unsupported'
}
