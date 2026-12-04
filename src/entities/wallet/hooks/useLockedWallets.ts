import { useAuthStore } from '@/kernel/auth'
import { useMemo } from 'react'
import { useWalletStore } from '../model/store'
import { lockedWalletAddresses } from '../model/vault'

/**
 * Addresses of in-app wallets the unlocked passcode does not open (locked
 * with a previous passcode). Empty while the app is locked.
 */
export function useLockedWallets(): string[] {
  const addresses = useWalletStore(s => s.addresses)
  const passcode = useAuthStore(s => s.passcode)
  return useMemo(() => lockedWalletAddresses(addresses, passcode), [addresses, passcode])
}
