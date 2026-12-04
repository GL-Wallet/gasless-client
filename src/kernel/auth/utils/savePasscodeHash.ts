import { cloudStorageService } from '@/kernel/cloud-storage'

import { md5 } from 'js-md5'

import { AUTH_STORAGE_KEY } from '../constants'

export async function saveHashedPasscodeToStorage(passcode: string) {
  try {
    const hash = md5.create().update(passcode)

    await cloudStorageService.set(AUTH_STORAGE_KEY, hash.hex())

    return hash.hex()
  }
  catch (error) {
    console.error('Error saving passcode:', error)
  }
}

/** Writes the passcode hash and throws when storage refuses (passcode change). */
export async function writePasscodeHashStrict(passcode: string): Promise<string> {
  const hash = md5(passcode)
  await cloudStorageService.backend.setItem(AUTH_STORAGE_KEY, JSON.stringify(hash))
  return hash
}
