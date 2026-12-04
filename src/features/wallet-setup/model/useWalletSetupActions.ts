import { getWallet, useWalletStore } from '@/entities/wallet'
import { useAuth } from '@/kernel/auth'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { useState } from 'react'
import { navigate } from 'wouter/use-browser-location'

import { obtainAppPasscode } from './app-passcode'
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

/**
 * Create / Import entry points shared by onboarding and the setup screen.
 * `onCancel`: Back on the passcode screen (before the screen that asked comes
 * back); the welcome uses it to show itself again.
 */
export function useWalletSetupActions({ onCancel }: { onCancel?: () => void } = {}) {
  const { authenticate } = useAuth()
  const { create } = useCreateWalletAndTrack()
  const [isBusy, setIsBusy] = useState(false)

  const handleCreate = async () => {
    if (isBusy)
      return
    setIsBusy(true)
    try {
      // Land on the backup screen in its final shape (the words appear once
      // the wallet exists), not on "/" (which would bounce through the
      // no-wallet redirect) or a screen that flashes by. If creating fails
      // (create shows its own toast), go back to the setup screen to retry.
      // ONE app passcode: setup only for the first wallet; otherwise the
      // unlocked session passcode or the unlock screen (verified in create).
      // A setup whose passcode could not be saved rejects (it showed a toast);
      // Back on the passcode screen rejects too (nothing created, no message).
      // The phrase is generated only after this, so a cancel leaves none behind.
      const passcode = await obtainAppPasscode(authenticate, ROUTES.SEED_PHRASE, onCancel).catch(() => null)
      if (!passcode)
        return
      let created = false
      try {
        created = await create({ passcode })
      }
      finally {
        if (!created)
          navigate(ROUTES.WALLET_SETUP, { replace: true })
      }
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
      await obtainAppPasscode(authenticate, ROUTES.WALLET_IMPORT, onCancel).catch(() => null)
    }
    finally {
      setIsBusy(false)
    }
  }

  return { isBusy, handleCreate, handleImport }
}
