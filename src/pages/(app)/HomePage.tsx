import { useWallet, useWalletStore } from '@/entities/wallet'
import { useStartAction } from '@/features/social/model/useStartAction'
import { IncomingInvitesBanner } from '@/features/social/ui/IncomingInvitesBanner'
import { IncomingRequestBanner } from '@/features/social/ui/IncomingRequestBanner'
import { WalletKindBadge } from '@/features/wallet-connect'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { feeIsInTrx } from '@/shared/config/flags'
import { hapticImpact } from '@/shared/lib/telegram'
import { CoinRain } from '@/shared/ui/coin-rain'
import { Sticker, STICKER_FOR } from '@/shared/ui/illustrations'
import {
  HomeFinishSetup,
  TrxNeededNotice,
  useDepositDetection,
  useHomeBalanceState,
  WalletLabel,
} from '@/widgets/home'
import { TabBar } from '@/widgets/tab-bar'
import { useMoneyArrived, WalletHome } from '@/widgets/wallet-home'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import PullToRefresh from 'react-simple-pull-to-refresh'

/** Home polls the balance and history this often while it is visible (money arrived). */
const HOME_POLL_MS = 20_000
/** Pull distance that refreshes (pt). */
const PULL_THRESHOLD = 64

/** Home, Telegram Wallet style (spec 005), on the sprint1 balance logic. */
export function HomePage() {
  const wallet = useWallet()
  useStartAction()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  const [fetchCount, setFetchCount] = useState(0)
  // First launch on this device: skeletons until the first fetch settles. Later
  // launches show the stored balance with "Updating…" (Telegram Wallet).
  // Per wallet: switching to a never-fetched wallet shows skeletons, not stale numbers.
  const hasCache = useMemo(() => hasFetchedBefore(wallet.address), [wallet.address])
  const [isFetching, setIsFetching] = useState(true)
  // Only the very first fetch: later polls keep the numbers and roll them (NumberFlow).
  const isFirstLoad = isFetching && !hasCache && fetchCount === 0
  const { entry, loaded } = useWalletSetupEntry(wallet.address)
  const { isEmpty, needsTrx, minTrx } = useHomeBalanceState(wallet)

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
      if (await fetchWalletBalances(wallet.address)) {
        setFetchCount(n => n + 1)
        markFetched(wallet.address)
      }
    }
    finally {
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
          // Spec 007: a connected wallet shows which app holds its keys (nothing for in-app wallets).
          header={<div className="flex justify-center empty:hidden"><WalletKindBadge wallet={wallet} /></div>}
          // Walt ref-04: the setup pill leads, under the balance, above the actions.
          setup={<HomeFinishSetup backupPending={entry?.backup === 'pending'} hasFunds={!isEmpty || isFirstLoad} />}
          notices={(
            <div className="flex flex-col gap-3 empty:hidden [&>section]:!m-0">
              {feeIsInTrx() && needsTrx && minTrx !== undefined && <TrxNeededNotice minTrx={minTrx} />}
              <IncomingRequestBanner />
              <IncomingInvitesBanner />
            </div>
          )}
          backupPending={entry?.backup === 'pending'}
        />
      </PullToRefresh>
      <TabBar />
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
