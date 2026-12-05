import { md5 } from 'js-md5'

import { cloudStorageService } from '@/kernel/cloud-storage'

import { AUTH_STORAGE_KEY } from '../constants'

/** Writes the passcode hash and throws when storage refuses (setup, passcode change). */
export async function writePasscodeHashStrict(passcode: string): Promise<string> {
  const hash = md5(passcode)
  await cloudStorageService.backend.setItem(AUTH_STORAGE_KEY, JSON.stringify(hash))
  return hash
}
