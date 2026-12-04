import { isExternalWallet, useWallet, useWalletStore } from '@/entities/wallet'
import { AppSettingsLink } from '@/features/app-settings'
import { BatchLink } from '@/features/Batch'
import { ReferralLink } from '@/features/referral'
import { WalletAssets } from '@/features/wallet-assets'
import { useWalletSetupEntry, WalletManagerDrawer } from '@/features/wallet-setup'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { ModeToggle } from '@/shared/ui/mode-toggle'
import {
  HomeEmptyState,
  HomeFinishSetup,
  HomeWalletCard,
  TrxNeededNotice,
  useDepositDetection,
  useHomeBalanceState,
} from '@/widgets/home'
import { memo, useCallback, useEffect, useState } from 'react'
import PullToRefresh from 'react-simple-pull-to-refresh'

const MemoizedWalletAssets = memo(WalletAssets)
const MemoizedWalletManagerDrawer = memo(WalletManagerDrawer)
const MemoizedReferralLink = memo(ReferralLink)
const MemoizedBatchLink = memo(BatchLink)

export function HomePage() {
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  const [fetchCount, setFetchCount] = useState(0)
  const { entry, loaded } = useWalletSetupEntry(wallet.address)
  const { isEmpty, needsTrx, minTrx } = useHomeBalanceState(wallet)

  useDepositDetection(wallet, entry?.origin, loaded, fetchCount)

  const handleUpdateBalance = useCallback(async () => {
    await fetchWalletBalances(wallet.address)
    setFetchCount(n => n + 1)
  }, [fetchWalletBalances, wallet.address])

  useEffect(() => {
    handleUpdateBalance()
  }, [handleUpdateBalance, wallet.address])

  return (
    <PullToRefresh onRefresh={handleUpdateBalance} pullingContent="">
      <div className="relative h-full flex flex-col items-center">
        <ModeToggle className="absolute top-1 left-0" />
        <AppSettingsLink className="absolute top-1 right-0" />
        <MemoizedWalletManagerDrawer />
        <HomeWalletCard
          className="mt-6"
          isEmpty={isEmpty}
          hideGetTrx={needsTrx}
        />
        {isEmpty && <HomeEmptyState className="mt-4" />}
        {needsTrx && minTrx !== undefined && (
          <TrxNeededNotice className="mt-4" minTrx={minTrx} />
        )}
        <MemoizedWalletAssets className="mt-4" />
        {/* Referral needs the Telegram user; batch signs N+1 txs with the in-app key (spec 007). */}
        {isTelegramRuntime() && <MemoizedReferralLink className="mt-4" />}
        {!isExternalWallet(wallet) && <MemoizedBatchLink className="mt-2" />}
        <HomeFinishSetup
          className="mt-8"
          backupPending={entry?.backup === 'pending'}
        />
      </div>
    </PullToRefresh>
  )
}
