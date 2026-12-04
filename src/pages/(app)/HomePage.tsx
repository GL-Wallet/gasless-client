import { useWallet, useWalletStore } from '@/entities/wallet'
import { useStartAction } from '@/features/social/model/useStartAction'
import { IncomingInvitesBanner } from '@/features/social/ui/IncomingInvitesBanner'
import { IncomingRequestBanner } from '@/features/social/ui/IncomingRequestBanner'
import { WalletKindBadge } from '@/features/wallet-connect'
import { useWalletSetupEntry } from '@/features/wallet-setup'
import { feeIsInTrx } from '@/shared/config/flags'
import { receivePath } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import {
  HomeFinishSetup,
  TrxNeededNotice,
  useDepositDetection,
  useHomeBalanceState,
  WalletLabel,
} from '@/widgets/home'
import { TabBar } from '@/widgets/tab-bar'
import { WalletHome } from '@/widgets/wallet-home'
import { Button } from '@telegram-apps/telegram-ui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'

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
  // Per wallet: switching to a never-fetched wallet shows skeletons, not stale numbers.
  const hasCache = useMemo(() => hasFetchedBefore(wallet.address), [wallet.address])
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
          // Owner decision: no wallet pill above the balance; the label itself picks the wallet (2+ wallets).
          balanceLabel={<WalletLabel />}
          // Spec 007: a connected wallet shows which app holds its keys (nothing for in-app wallets).
          header={<div className="flex justify-center empty:hidden"><WalletKindBadge wallet={wallet} /></div>}
          // Walt ref-04: the setup card leads, 24 pt under the balance, 12 pt above the actions.
          setup={<HomeFinishSetup className="!mb-3" backupPending={entry?.backup === 'pending'} hasFunds={!isEmpty || isFirstLoad} />}
          notices={(
            <div className="flex flex-col gap-3 pb-3 empty:hidden [&>section]:!m-0">
              {feeIsInTrx() && needsTrx && minTrx !== undefined && <TrxNeededNotice minTrx={minTrx} />}
              <IncomingRequestBanner />
              <IncomingInvitesBanner />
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
