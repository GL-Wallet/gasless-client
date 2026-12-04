import { useWallet, useWalletStore } from '@/entities/wallet'
import { useStartAction } from '@/features/social/model/useStartAction'
import { IncomingInvitesBanner } from '@/features/social/ui/IncomingInvitesBanner'
import { IncomingRequestBanner } from '@/features/social/ui/IncomingRequestBanner'
import { useWalletSetupEntry, WalletManagerDrawer } from '@/features/wallet-setup'
import { receivePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import {
  HomeFinishSetup,
  TrxNeededNotice,
  useDepositDetection,
  useHomeBalanceState,
} from '@/widgets/home'
import { TabBar } from '@/widgets/tab-bar'
import { WalletHome } from '@/widgets/wallet-home'
import { Button } from '@telegram-apps/telegram-ui'
import { memo, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'

const MemoizedWalletManagerDrawer = memo(WalletManagerDrawer)

/** Home, Telegram Wallet style (spec 005), on the sprint1 balance logic. */
export function HomePage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  useStartAction()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  const [fetchCount, setFetchCount] = useState(0)
  // First launch on this device: skeletons until the first fetch settles. Later
  // launches show the stored balance with "Updating…" (Telegram Wallet).
  const [hasCache] = useState(() => hasFetchedBefore(wallet.address))
  const [isFetching, setIsFetching] = useState(true)
  const isFirstLoad = isFetching && !hasCache
  const { entry, loaded } = useWalletSetupEntry(wallet.address)
  const { isEmpty, needsTrx, minTrx } = useHomeBalanceState(wallet)

  useDepositDetection(wallet, entry?.origin, loaded, fetchCount)

  const handleUpdateBalance = useCallback(async () => {
    try {
      // Count only real updates of this wallet's balances, so deposit detection
      // never compares against a fetch that didn't happen.
      setIsFetching(true)
      if (await fetchWalletBalances(wallet.address)) {
        setFetchCount(n => n + 1)
        markFetched(wallet.address)
      }
    }
    finally {
      setIsFetching(false)
    }
  }, [fetchWalletBalances, wallet.address])

  useEffect(() => {
    handleUpdateBalance()
  }, [handleUpdateBalance, wallet.address])

  // Full-bleed container: the history sheet spans edge to edge (PullToRefresh clips overflow).
  return (
    <>
      <PullToRefresh onRefresh={handleUpdateBalance} pullingContent="" className="-mx-4 !w-auto">
        <WalletHome
          className="px-4"
          loading={isFirstLoad}
          refreshing={isFetching && hasCache}
          header={(
            <header className="flex w-full justify-center">
              <MemoizedWalletManagerDrawer />
            </header>
          )}
          notices={(
            <div className="flex flex-col gap-4 pb-4 empty:hidden [&>section]:m-0">
              {needsTrx && minTrx !== undefined && <TrxNeededNotice minTrx={minTrx} />}
              <IncomingRequestBanner />
              <IncomingInvitesBanner />
              <HomeFinishSetup backupPending={entry?.backup === 'pending'} hasFunds={!isEmpty} />
            </div>
          )}
          emptyAction={isEmpty && !isFirstLoad
            ? (
                <Button mode="filled" size="m" className="min-h-11" onClick={() => navigateForward(receivePath('empty_state'))}>
                  {t('home.empty.button', 'Receive USDT')}
                </Button>
              )
            : undefined}
        />
      </PullToRefresh>
      <TabBar />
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
