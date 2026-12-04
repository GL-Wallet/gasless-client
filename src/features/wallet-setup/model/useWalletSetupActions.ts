import { getWallet, useWalletStore } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { useState } from 'react'
import { navigate } from 'wouter/use-browser-location'

import { useWalletSetupStatus } from './setupStatus'
import { useCreateWallet } from './useCreateWallet'

/**
 * Wraps the unchanged create logic: `createWallet` resolves even when it fails
 * (it shows a toast itself), so success is read from the wallet store.
 */
export function useCreateWalletAndTrack() {
  const { isLoading, createWallet } = useCreateWallet()
  const markCreated = useWalletSetupStatus(s => s.markCreated)

  const create = async (data: { passcode: string, name?: string }) => {
    const before = useWalletStore.getState().addresses.length
    await createWallet(data)
    const after = useWalletStore.getState().addresses.length
    const wallet = getWallet()
    if (after <= before || !wallet)
      return false

    markCreated(wallet.address)
    track('wallet_created')
    return true
  }

  return { isLoading, create }
}

/** Create / Import entry points shared by onboarding and the setup screen. */
export function useWalletSetupActions() {
  const { authenticate } = useAuth()
  const { create } = useCreateWalletAndTrack()
  const [isBusy, setIsBusy] = useState(false)

  const handleCreate = async () => {
    if (isBusy)
      return
    setIsBusy(true)
    try {
      // Land on the setup screen, not on "/" (which would bounce through the
      // no-wallet redirect) while the wallet is being created.
      const passcode = await authenticate({
        actionType: 'setup',
        redirectTo: ROUTES.WALLET_SETUP,
      })
      if (await create({ passcode }))
        navigate(ROUTES.SEED_PHRASE)
    }
    finally {
      setIsBusy(false)
    }
  }

  const handleImport = async () => {
    if (isBusy)
      return
    setIsBusy(true)
    try {
      await authenticate({
        actionType: 'setup',
        redirectTo: ROUTES.WALLET_IMPORT,
      })
    }
    finally {
      setIsBusy(false)
    }
  }

  return { isBusy, handleCreate, handleImport }
}
