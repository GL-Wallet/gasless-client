/**
 * DEV ONLY (spec 015): the own-wallet screens in every state, over the real
 * Home, with made-up wallets. Used by the screenshot harness
 * (e2e/own-wallet-shots.spec.ts). The route and this module are removed from
 * production builds (import.meta.env.DEV).
 *
 * /__own-wallet?state=<state>  (home-trust: Home on "Trust savings", a connected wallet with 0 TRX)
 */
import type { Wallet } from '@/entities/wallet'
import type { SignStep } from '@/features/wallet-actions'
import type { AppErrorInfo } from '@/shared/lib/api-error'
import { LargeTitle, Subheadline } from '@telegram-apps/telegram-ui'
import { useEffect, useState } from 'react'
import { useSearch } from 'wouter'
import { useWalletStore } from '@/entities/wallet'
import { SigningSheet, useSigningProgress } from '@/features/wallet-actions'
import { ConnectWallet, ConnectWalletSheet } from '@/features/wallet-connect'
import { walletId, WalletLabelPicker, WalletSwitcherSheet } from '@/features/wallet-switcher'
import { HomePage } from '@/pages/(app)/HomePage'

// Throwaway look-alike addresses (not real accounts).
const FIXTURES: Wallet[] = [
  { kind: 'mnemonic', name: 'Main', address: 'TQx7mF2wJ8vR3nK5pL9sD4hG6tY1uE8cBz', encryptedMnemonic: 'dev-gallery-not-a-real-phrase', balances: { USDT: 1284.5, TRX: 42 } },
  { kind: 'tronlink', name: 'TronLink 5pqH', address: 'TNa4Kc8Wq2Lr7Ys1Bm6Xv3Dz9Hf5pqHgJt', balances: { USDT: 250, TRX: 30 } },
  { kind: 'walletconnect', wcWalletId: 'trust', name: 'Trust savings', address: 'TJr9Zt2Vh6Pq4Mx8Lc1Nb5Ks3Wd7Fy9KqZ', balances: { USDT: 18_420.75, TRX: 0 } },
]

const RECIPIENT = 'TRc1pXm4Nq8Vs2Kd6Lh9Jf3Bw7Gt5Yz2Ab'
const DEPOSIT = 'TFee8Gs3Lm6Qw1Nz4Xc9Vb2Hj7Kp5Rt3Dd'
const STEPS: SignStep[] = [
  { purpose: 'payment', amount: 120, token: 'USDT', to: RECIPIENT },
  { purpose: 'fee', amount: 4.2, token: 'TRX', to: DEPOSIT },
]
const WC_URI = 'wc:7f6e2a9c1b8d4e3f@2?relay-protocol=irn&symKey=0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0'

function errorOf(code: string): AppErrorInfo {
  return { code, operationId: 'op-7Q2K', outcomeUnknown: false, serverMessage: undefined }
}

export function OwnWalletGalleryPage() {
  const state = new URLSearchParams(useSearch()).get('state') ?? 'switcher'
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(true)

  useEffect(() => {
    const signing = state.startsWith('sign') || state === 'home-connected'
    // Signing states run on the TronLink wallet; the rest on the in-app one.
    // Keep the made-up balances: Home's refresh would replace them with the mock's.
    useWalletStore.setState({ addresses: FIXTURES, activeIndex: signing ? 1 : state === 'home-trust' ? 2 : 0, fetchWalletBalances: async () => true })
    if (state === 'sign-progress-1' || state === 'sign-progress-2') {
      const step = state === 'sign-progress-1' ? 1 : 2
      useSigningProgress.setState({
        request: { ...STEPS[step - 1], step, total: 2 },
        kind: 'tronlink',
        controller: new AbortController(),
      })
    }
    else if (state === 'sign-sending') {
      // Both requests answered: one open request, then none, while signing.
      useSigningProgress.setState({ request: { ...STEPS[1], step: 2, total: 2 }, kind: 'tronlink', controller: new AbortController() })
      setTimeout(() => useSigningProgress.setState({ request: undefined, controller: undefined }), 300)
    }
    else {
      useSigningProgress.setState({ request: undefined, controller: undefined })
    }
    setReady(true)
  }, [state])

  if (!ready)
    return null

  const errorCode = {
    'sign-error-rejected': 'WALLET_REJECTED',
    'sign-error-altered': 'WALLET_ALTERED_TX',
    'sign-error-timeout': 'WALLET_TIMEOUT',
  }[state]

  // Where the picker goes on Home (owner design): it replaces the "Total
  // balance" label when there are 2+ wallets. Home itself is feat/tgui's.
  if (state === 'picker' || state === 'picker-single') {
    const wallets = state === 'picker' ? FIXTURES : FIXTURES.slice(0, 1)
    return (
      <div className="flex flex-col items-center gap-1 pt-6 text-center" data-testid="picker-mock">
        <WalletLabelPicker wallets={wallets} activeId={walletId(wallets[0])} onSelect={() => {}}>
          <Subheadline level="1" className="flex h-5 items-center text-ds-text-secondary">Total balance</Subheadline>
        </WalletLabelPicker>
        <LargeTitle weight="1" className="tabular text-[44px] leading-[52px] text-ds-text">$1,284.50</LargeTitle>
      </div>
    )
  }

  // The /connect-wallet page itself, with WalletConnect on (dev has no project id).
  if (state === 'connect-page' || state === 'connect-page-qr') {
    return (
      <ConnectWallet
        entry="gallery"
        previewState={state === 'connect-page' ? { status: 'idle' } : { status: 'connecting', kind: 'walletconnect', uri: WC_URI }}
      />
    )
  }

  return (
    <>
      <HomePage />
      {state === 'switcher' && <WalletSwitcherSheet open={open} onOpenChange={setOpen} />}
      {state === 'connect' && <ConnectWalletSheet open={open} onOpenChange={setOpen} entry="gallery" previewState={{ status: 'idle' }} />}
      {state === 'connect-qr' && (
        <ConnectWalletSheet
          open={open}
          onOpenChange={setOpen}
          entry="gallery"
          previewState={{ status: 'connecting', kind: 'walletconnect', uri: WC_URI }}
        />
      )}
      {state.startsWith('sign') && (
        <SigningSheet
          open={open}
          onOpenChange={setOpen}
          steps={STEPS}
          onSign={() => {}}
          signing={state === 'sign-sending'}
          error={errorCode ? errorOf(errorCode) : undefined}
        />
      )}
    </>
  )
}
