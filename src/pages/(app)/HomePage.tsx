import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import PullToRefresh from 'react-simple-pull-to-refresh'
import { useWallet, useWalletStore } from '@/entities/wallet'
import { useStartAction } from '@/features/social/model/useStartAction'
import { IncomingInvitesBanner } from '@/features/social/ui/IncomingInvitesBanner'
import { IncomingRequestBanner } from '@/features/social/ui/IncomingRequestBanner'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { hapticImpact } from '@/shared/lib/telegram'
import { CoinRain } from '@/shared/ui/coin-rain'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import {
  HomeFinishSetup,
  useDepositDetection,
  useHomeBalanceState,
  WalletLabel,
} from '@/widgets/home'
import { FeeFuel, useMoneyArrived, WalletHome } from '@/widgets/wallet-home'

/** Home polls the balance and history this often while it is visible (money arrived). */
const HOME_POLL_MS = 20_000
/** Pull distance that refreshes (pt). */
const PULL_THRESHOLD = 64

/** Home, Telegram Wallet style (spec 005), on the sprint1 balance logic. */
export function HomePage() {
  // A payment request link opens its checkout straight after the passcode: Home does not paint first.
  const openingPayRequest = useStartAction()
  return openingPayRequest ? null : <HomeScreen />
}

function HomeScreen() {
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  const [fetchCount, setFetchCount] = useState(0)
  // First launch on this device: skeletons until the first fetch settles. Later
  // launches show the stored balance with "Updating…" (Telegram Wallet).
  // Per wallet: switching to a never-fetched wallet shows skeletons, not stale numbers.
  const hasCache = useMemo(() => hasFetchedBefore(wallet.address), [wallet.address])
  const [isFetching, setIsFetching] = useState(true)
  // The last read failed: the stored figure on screen is the last known one, not the
  // current balance. The store leaves it untouched, so it is never replaced by zeros.
  const [balanceUnavailable, setBalanceUnavailable] = useState(false)
  // Only the very first fetch: later polls keep the numbers and roll them (NumberFlow).
  const isFirstLoad = isFetching && !hasCache && fetchCount === 0
  const { entry, loaded } = useWalletSetupEntry(wallet.address)
  const { isEmpty } = useHomeBalanceState(wallet)

  useDepositDetection(wallet, entry?.origin, loaded, fetchCount)
  const rainKey = useMoneyArrived(wallet.address)
  const queryClient = useQueryClient()

  const handleUpdateBalance = useCallback(async () => {
    try {
      // Count only real updates of this wallet's balances, so deposit detection
      // never compares against a fetch that didn't happen.
      setIsFetching(true)
      // History too: a new incoming row is what "money arrived" looks for.
      void queryClient.invalidateQueries({ queryKey: ['history', wallet.address] })
      const ok = await fetchWalletBalances(wallet.address)
      // A failed read (`false`) or a throw leaves the last known balances in the store;
      // say so instead of painting that figure as the current one.
      setBalanceUnavailable(!ok)
      if (ok) {
        setFetchCount(n => n + 1)
        markFetched(wallet.address)
      }
    }
    catch {
      // Never an unhandled rejection: the poll and pull-to-refresh both land here.
      setBalanceUnavailable(true)
    }
    finally {
      // Clears the "Updating" label whether the read worked or not.
      setIsFetching(false)
    }
  }, [fetchWalletBalances, queryClient, wallet.address])

  useEffect(() => {
    handleUpdateBalance()
  }, [handleUpdateBalance, wallet.address])

  // Balance poll while Home is on screen; `gasless:refresh` asks for one now (dev mock "Simulate incoming").
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible')
        void handleUpdateBalance()
    }
    const id = window.setInterval(tick, HOME_POLL_MS)
    window.addEventListener('gasless:refresh', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('gasless:refresh', tick)
    }
  }, [handleUpdateBalance])

  // Pull to refresh: the haptic marks the release past the threshold; the
  // sticker drops in while the balance and history load. Telegram's swipe-to-close
  // is off app-wide (initTelegram: swipeBehavior.disableVertical), so no conflict.
  const pullRefresh = useCallback(async () => {
    hapticImpact('medium')
    await handleUpdateBalance()
  }, [handleUpdateBalance])

  // Full-bleed container: the ambient glow spans edge to edge (PullToRefresh clips overflow).
  return (
    <>
      <PullToRefresh
        onRefresh={pullRefresh}
        pullDownThreshold={PULL_THRESHOLD}
        maxPullDownDistance={110}
        resistance={2}
        pullingContent={<div className="ptr-sticker" data-testid="ptr-pulling"><Sticker name={STICKER_FOR.homeRefresh} size={36} loop="once" /></div>}
        refreshingContent={<div className="ptr-sticker ptr-sticker--drop" data-testid="ptr-refreshing"><Sticker name={STICKER_FOR.homeRefresh} size={36} /></div>}
        className="-mx-4 !w-auto"
      >
        <WalletHome
          className="px-4"
          loading={isFirstLoad}
          refreshing={isFetching && hasCache}
          // Owner decision: no wallet pill above the balance; the label itself picks the wallet (2+ wallets).
          balanceLabel={<WalletLabel />}
          // Walt ref-04: the setup pill leads, under the balance, above the actions.
          setup={<HomeFinishSetup backupPending={entry?.backup === 'pending'} hasFunds={!isEmpty || isFirstLoad} />}
          notices={(
            <div className="flex flex-col gap-3 empty:hidden [&>section]:!m-0">
              {/* No TRX for the fee: the fee-fuel card in its empty state (one component with the OK state on Home). */}
              <FeeFuel placement="notice" />
              <IncomingRequestBanner />
              <IncomingInvitesBanner />
            </div>
          )}
          // The last read failed: the figure above is the last known one, not current.
          unavailable={balanceUnavailable}
          onRetry={() => void handleUpdateBalance()}
          backupPending={entry?.backup === 'pending'}
        />
      </PullToRefresh>
      <CoinRain playKey={rainKey} />
    </>
  )
}

const FETCHED_KEY = 'ui.balanceFetched.'

function hasFetchedBefore(address: string) {
  try {
    return localStorage.getItem(FETCHED_KEY + address) === '1'
  }
  catch {
    return false
  }
}

function markFetched(address: string) {
  try {
    localStorage.setItem(FETCHED_KEY + address, '1')
  }
  catch {}
}
