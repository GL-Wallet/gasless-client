import type { ExternalSignerKind, WcWallet } from '@/kernel/signer'
import { useCallback, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'
import { useAppSettingsStore } from '@/entities/app-settings'
import { useWalletStore } from '@/entities/wallet'
import { connectWallet, getErrorCode, getExternalSigner, SignerError } from '@/kernel/signer'
import { isWebAuthEnabled, signInWithWallet } from '@/kernel/web-auth'
import { ROUTES } from '@/shared/constants/routes'
import { track } from '@/shared/lib/analytics'
import { axiosInstance } from '@/shared/lib/axios'
import { getRuntimeMode, isTelegramRuntime } from '@/shared/lib/runtime'
import { WALLET_LABELS } from './wallets'

export type ConnectState
  = | { status: 'idle' }
    | { status: 'connecting', kind: ExternalSignerKind, uri?: string }
    | { status: 'error', kind: ExternalSignerKind, code: string, message: string }

/**
 * Connects an external wallet and adds it to the wallet list. On the plain
 * web with VITE_WEB_AUTH=1 it then signs in with a message signature.
 */
export interface ConnectOptions {
  /**
   * WalletConnect: which wallet app the user opened. Read after pairing, since
   * the user picks it on the pairing screen (after connect() started).
   */
  getWcWalletId?: () => WcWallet['id'] | undefined
  /** Reconnect: the wallet must come back on this address, or nothing is added. */
  expectedAddress?: string
}

/**
 * `onConnected` (spec 015): the connect sheet closes itself instead of the
 * default navigation to Home.
 */
export function useConnectWallet(entry: string, onConnected?: (address: string) => void, initialState?: ConnectState) {
  const { t } = useTranslation()
  const addNewWallet = useWalletStore(s => s.addNewWallet)
  const updateSettings = useAppSettingsStore(s => s.updateSettings)
  const [state, setState] = useState<ConnectState>(initialState ?? { status: 'idle' })
  // Each attempt has a number; Cancel / unmount / a newer attempt make the
  // answer of an older one be ignored (no late "wallet added, go Home").
  const attempt = useRef(0)

  const connect = useCallback(async (kind: ExternalSignerKind, options: ConnectOptions = {}) => {
    const id = ++attempt.current
    const current = () => id === attempt.current
    setState({ status: 'connecting', kind })
    track('wallet_connect_start', { wallet_type: kind, entry, runtime: getRuntimeMode() })
    try {
      const address = await connectWallet(kind, {
        onUri: uri => current() && setState({ status: 'connecting', kind, uri }),
        fresh: !!options.expectedAddress,
      })
      if (!current())
        return
      if (options.expectedAddress && address !== options.expectedAddress) {
        throw new SignerError(
          'WALLET_NOT_CONNECTED',
          t('ownWallet.connect.otherAccount', {
            address: options.expectedAddress,
            defaultValue: `The wallet is on another account. Switch it to ${options.expectedAddress} and try again.`,
          }),
        )
      }
      await addNewWallet({
        kind,
        address,
        name: `${WALLET_LABELS[kind]} ${address.slice(-4)}`,
        wcWalletId: kind === 'walletconnect' ? (options.getWcWalletId?.() ?? 'other') : undefined,
      })
      if (!current())
        return
      updateSettings({ isNewest: false })
      track('wallet_connected', { wallet_type: kind, entry, runtime: getRuntimeMode() })

      if (!isTelegramRuntime() && isWebAuthEnabled()) {
        try {
          await signInWithWallet(axiosInstance, await getExternalSigner(kind, address))
        }
        catch (error) {
          console.warn('[web-auth] sign-in failed', error)
          toast.error(t('ownWallet.connect.signInFailed', { defaultValue: 'Connected, but sign-in failed. Sending still works.' }))
        }
      }

      // Closed or cancelled during sign-in: no late navigation.
      if (!current())
        return
      setState({ status: 'idle' })
      if (onConnected)
        onConnected(address)
      else
        navigate(ROUTES.HOME)
    }
    catch (error) {
      if (!current())
        return
      const code = getErrorCode(error)
      const message = error instanceof Error ? error.message : String(error)
      track('wallet_connect_failed', { wallet_type: kind, entry, code })
      setState({ status: 'error', kind, code, message })
    }
  }, [addNewWallet, entry, onConnected, t, updateSettings])

  const reset = useCallback(() => {
    attempt.current++
    setState({ status: 'idle' })
  }, [])

  return { state, connect, reset }
}
