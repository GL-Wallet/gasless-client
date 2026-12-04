import { useWalletStore } from '@/entities/wallet'
import { track } from '@/shared/lib/analytics'
import { useInitData, useMiniApp } from '@telegram-apps/sdk-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { recordWriteAccess } from '../api/notifications.api'

const STORAGE_KEY = 'gasless.notifications.prompt'
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000

interface StoredState {
  enabled?: boolean
  dismissedAt?: number
  syncedAddresses?: string
}

function readState(): StoredState {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as StoredState
  }
  catch {
    return {}
  }
}

function writeState(patch: StoredState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readState(), ...patch }))
  }
  catch {
    // storage unavailable: the prompt may show again, nothing else breaks
  }
}

export type PromptStatus = 'hidden' | 'visible' | 'requesting' | 'enabled' | 'error'

/**
 * Asks for Telegram write access at a useful moment (after a transfer, on Receive),
 * so the bot can send "Received X USDT" and transfer status messages.
 *
 * - Hidden when already enabled, when the user dismissed it in the last 14 days,
 *   or outside Telegram (no requestWriteAccess support).
 * - If initData already allows messages (user started the bot), it registers the
 *   wallet addresses silently and never shows the card.
 */
export function useNotificationsPrompt() {
  const miniApp = useMiniApp(true)
  const initData = useInitData(true)
  const wallets = useWalletStore(state => state.addresses)
  const addresses = useMemo(() => wallets.map(w => w.address).filter(Boolean), [wallets])
  const addressesKey = addresses.join(',')

  // 'silent': enabled in an earlier session; never prompt, only keep addresses in sync.
  const [phase, setPhase] = useState<'idle' | 'silent' | 'requesting' | 'enabled' | 'error' | 'dismissed'>(() => {
    const stored = readState()
    if (stored.enabled)
      return 'silent'
    return stored.dismissedAt && Date.now() - stored.dismissedAt < DISMISS_FOR_MS ? 'dismissed' : 'idle'
  })
  const shownTracked = useRef(false)

  const supported = !!miniApp && (() => {
    try {
      return miniApp.supports('requestWriteAccess')
    }
    catch {
      return false
    }
  })()
  const alreadyAllowed = initData?.user?.allowsWriteToPm === true
  const silent = alreadyAllowed || phase === 'silent'

  // Bot can already write: keep the backend's address list in sync, no prompt.
  useEffect(() => {
    if (!silent || !addressesKey || readState().syncedAddresses === addressesKey)
      return
    recordWriteAccess({ granted: true, addresses })
      .then(() => writeState({ enabled: true, syncedAddresses: addressesKey }))
      .catch(() => undefined)
    // addresses is derived from addressesKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [silent, addressesKey])

  let status: PromptStatus = 'hidden'
  if (phase === 'requesting' || phase === 'enabled' || phase === 'error')
    status = phase
  else if (phase === 'idle' && !silent && supported)
    status = 'visible'

  useEffect(() => {
    if (status === 'visible' && !shownTracked.current) {
      shownTracked.current = true
      track('notifications_prompt_shown')
    }
  }, [status])

  const enable = useCallback(async () => {
    if (!miniApp)
      return
    setPhase('requesting')
    try {
      const result = await miniApp.requestWriteAccess()
      if (result !== 'allowed') {
        writeState({ dismissedAt: Date.now() })
        setPhase('dismissed')
        return
      }
      writeState({ enabled: true })
      track('notifications_enabled')
      setPhase('enabled')
      try {
        await recordWriteAccess({ granted: true, addresses })
        writeState({ syncedAddresses: addressesKey })
      }
      catch {
        // Telegram already granted access; the next mount retries the sync.
      }
    }
    catch {
      setPhase('error')
    }
  }, [miniApp, addresses, addressesKey])

  const dismiss = useCallback(() => {
    writeState({ dismissedAt: Date.now() })
    setPhase('dismissed')
  }, [])

  return { status, enable, dismiss }
}
