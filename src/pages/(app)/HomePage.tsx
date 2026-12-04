import { useWallet, useWalletStore } from '@/entities/wallet'
import { BatchLink } from '@/features/Batch'
import { ReferralLink } from '@/features/referral'
import { useWalletSetupEntry, WalletManagerDrawer } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import {
  HomeEmptyState,
  HomeFinishSetup,
  TrxNeededNotice,
  useDepositDetection,
  useHomeBalanceState,
} from '@/widgets/home'
import { WalletHome } from '@/widgets/wallet-home'
import { IconButton } from '@telegram-apps/telegram-ui'
import { Settings } from 'lucide-react'
import { memo, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'

const MemoizedWalletManagerDrawer = memo(WalletManagerDrawer)
const MemoizedReferralLink = memo(ReferralLink)
const MemoizedBatchLink = memo(BatchLink)

/** Home, Telegram Wallet style (spec 005), on the sprint1 balance logic. */
export function HomePage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  const [fetchCount, setFetchCount] = useState(0)
  // Skeletons until the first balance fetch settles.
  const [isFirstLoad, setIsFirstLoad] = useState(true)
  const { entry, loaded } = useWalletSetupEntry(wallet.address)
  const { isEmpty, needsTrx, minTrx } = useHomeBalanceState(wallet)

  useDepositDetection(wallet, entry?.origin, loaded, fetchCount)

  const handleUpdateBalance = useCallback(async () => {
    try {
      // Count only real updates of this wallet's balances, so deposit detection
      // never compares against a fetch that didn't happen.
      if (await fetchWalletBalances(wallet.address))
        setFetchCount(n => n + 1)
    }
    finally {
      setIsFirstLoad(false)
    }
  }, [fetchWalletBalances, wallet.address])

  useEffect(() => {
    handleUpdateBalance()
  }, [handleUpdateBalance, wallet.address])

  // Full-bleed container: the history sheet spans edge to edge (PullToRefresh clips overflow).
  return (
    <PullToRefresh onRefresh={handleUpdateBalance} pullingContent="" className="-mx-4 !w-auto">
      <WalletHome
        className="px-4"
        loading={isFirstLoad}
        header={(
          <header className="grid w-full grid-cols-[2.75rem_1fr_2.75rem] items-center">
            <span />
            <div className="flex justify-center">
              <MemoizedWalletManagerDrawer />
            </div>
            <IconButton
              mode="plain"
              size="l"
              aria-label={t('setting.title', 'Settings')}
              onClick={() => navigateForward(ROUTES.APP_SETTINGS)}
            >
              <Settings className="size-6" />
            </IconButton>
          </header>
        )}
        footer={(
          <div className="flex flex-col gap-4 pb-6">
            {isEmpty && !isFirstLoad && <HomeEmptyState />}
            {needsTrx && minTrx !== undefined && <TrxNeededNotice minTrx={minTrx} />}
            <HomeFinishSetup backupPending={entry?.backup === 'pending'} />
            <div className="flex flex-col gap-2">
              <MemoizedReferralLink />
              <MemoizedBatchLink className="mt-0" />
            </div>
          </div>
        )}
      />
    </PullToRefresh>
  )
}
