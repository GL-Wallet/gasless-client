import type { Wallet } from '@/entities/wallet'
import type { NotificationSettings } from '../api/notifications.api'
import { useWalletStore } from '@/entities/wallet'
import { getPasscode, useAuth } from '@/kernel/auth'
import { decryptAndGetWallet, signMessageV2 } from '@/kernel/tron'
import { track } from '@/shared/lib/analytics'
import { useInitData, useMiniApp } from '@telegram-apps/sdk-react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { create } from 'zustand'
import { ownershipMessage, recordWriteAccess } from '../api/notifications.api'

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

/** Most addresses sent to the backend; the active wallet always goes first. */
const MAX_ADDRESSES = 5
/** requestWriteAccess can hang on some clients; give up so the card never sticks in "requesting". */
const REQUEST_TIMEOUT_MS = 30_000
/** The passcode screen can be left without entering it; don't wait forever. */
const AUTH_TIMEOUT_MS = 3 * 60_000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

type Phase = 'idle' | 'synced' | 'requesting' | 'enabled' | 'error' | 'dismissed'

function initialPhase(): Phase {
  const stored = readState()
  if (stored.enabled)
    return 'synced'
  return stored.dismissedAt && Date.now() - stored.dismissedAt < DISMISS_FOR_MS ? 'dismissed' : 'idle'
}

// Module-level so the flow survives the remount caused by the passcode screen.
const usePromptPhase = create<{ phase: Phase }>(() => ({ phase: initialPhase() }))
const setPhase = (phase: Phase) => usePromptPhase.setState({ phase })

/** Signs the ownership message for each address with that wallet's own key (local only). */
function signAddresses(wallets: Wallet[], addresses: string[], telegramId: number, passcode: string) {
  const signatures: Record<string, string> = {}
  for (const address of addresses) {
    const wallet = wallets.find(w => w.address === address)
    if (!wallet)
      continue
    try {
      const { address: derived, privateKey } = decryptAndGetWallet(wallet.encryptedMnemonic, passcode)
      if (derived !== address)
        continue
      signatures[address] = signMessageV2(ownershipMessage(address, telegramId), privateKey)
    }
    catch {
      // Can't prove ownership of this one: leave it out.
    }
  }
  return signatures
}

/**
 * Asks for Telegram write access at a useful moment (after a transfer, on Receive),
 * so the bot can send "Received X USDT" and transfer status messages.
 *
 * - Nothing is signed or sent without an explicit tap on "Turn on". That tap is the
 *   opt-in to incoming-USDT alerts (`incoming: true`), and the card copy says so.
 * - Flow: Telegram write-access dialog (skipped if initData already allows messages),
 *   then the passcode (skipped if the wallet is unlocked), then one ownership signature
 *   per address, then POST. On `unverified` it re-signs and retries once, never more.
 * - Hidden when the current addresses were already registered, when the user dismissed
 *   it in the last 14 days, or when "Turn on" can't work. A newly added wallet shows the
 *   card again (it needs its own signature, so it is never synced silently).
 */
export function useNotificationsPrompt() {
  const miniApp = useMiniApp(true)
  const initData = useInitData(true)
  const { authenticate } = useAuth()
  const wallets = useWalletStore(state => state.addresses)
  const activeIndex = useWalletStore(state => state.activeIndex)
  const addresses = useMemo(() => {
    const active = wallets[activeIndex]?.address
    const all = wallets.map(w => w.address).filter(Boolean)
    const ordered = active ? [active, ...all.filter(a => a !== active)] : all
    return ordered.slice(0, MAX_ADDRESSES)
  }, [wallets, activeIndex])
  const addressesKey = addresses.join(',')
  const phase = usePromptPhase(state => state.phase)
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
  const telegramId = initData?.user?.id
  const needsSync = phase === 'synced' && readState().syncedAddresses !== addressesKey

  let status: PromptStatus = 'hidden'
  if (phase === 'requesting' || phase === 'enabled' || phase === 'error')
    status = phase
  else if ((phase === 'idle' || needsSync) && (supported || alreadyAllowed) && addresses.length > 0 && !!telegramId)
    status = 'visible'

  useEffect(() => {
    if (status === 'visible' && !shownTracked.current) {
      shownTracked.current = true
      track('notifications_prompt_shown')
    }
  }, [status])

  const enable = useCallback(async () => {
    const app = alreadyAllowed ? null : miniApp
    if ((!alreadyAllowed && !app) || !telegramId || usePromptPhase.getState().phase === 'requesting')
      return
    setPhase('requesting')
    try {
      if (app) {
        const result = await withTimeout(app.requestWriteAccess(), REQUEST_TIMEOUT_MS)
        if (result !== 'allowed') {
          writeState({ dismissedAt: Date.now() })
          setPhase('dismissed')
          return
        }
      }

      const passcode = getPasscode() || await withTimeout(authenticate(), AUTH_TIMEOUT_MS)
      if (!passcode)
        throw new Error('No passcode')

      const sign = (list: string[]) => signAddresses(useWalletStore.getState().addresses, list, telegramId, passcode)
      const signatures = sign(addresses)
      const signed = addresses.filter(a => signatures[a])
      if (!signed.length)
        throw new Error('Could not sign any address')

      // TODO(notifications): surface `rejected` reasons ('invalid' | 'limit') to the user.
      const settings: NotificationSettings = await recordWriteAccess({ granted: true, addresses: signed, signatures, incoming: true })
      const unverified = settings.addresses?.rejected.filter(r => r.reason === 'unverified').map(r => r.address) ?? []
      if (unverified.length) {
        // One retry with fresh signatures for the unverified ones. Never loop.
        const resigned = { ...signatures, ...sign(unverified) }
        await recordWriteAccess({ granted: true, addresses: signed, signatures: resigned, incoming: true })
      }

      writeState({ enabled: true, syncedAddresses: addressesKey })
      track('notifications_enabled')
      setPhase('enabled')
    }
    catch {
      setPhase('error')
    }
  }, [miniApp, alreadyAllowed, telegramId, authenticate, addresses, addressesKey])

  const dismiss = useCallback(() => {
    writeState({ dismissedAt: Date.now() })
    setPhase('dismissed')
  }, [])

  return { status, enable, dismiss }
}
