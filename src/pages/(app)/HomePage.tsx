import { useWallet, useWalletStore } from '@/entities/wallet'
import { FinishSettingUp } from '@/features/app-settings'
import { WalletManagerDrawer } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { WalletHome } from '@/widgets/wallet-home'
import { IconButton } from '@telegram-apps/telegram-ui'
import { Settings } from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'
import PullToRefresh from 'react-simple-pull-to-refresh'
import { navigate } from 'wouter/use-browser-location'

const MemoizedFinishSettingUp = React.memo(FinishSettingUp)
const MemoizedWalletManagerDrawer = React.memo(WalletManagerDrawer)

/** Home, TGUI reference screen (spec 005). Balance logic unchanged. */
export function HomePage() {
  const wallet = useWallet()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  // UI-only: skeletons until the first balance fetch settles.
  const [isFirstLoad, setIsFirstLoad] = useState(true)

  const handleUpdateBalance = useCallback(async () => {
    try {
      await fetchWalletBalances(wallet.address)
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
          <header className="grid w-full grid-cols-[2.5rem_1fr_2.5rem] items-center">
            <span />
            <div className="flex justify-center">
              <MemoizedWalletManagerDrawer />
            </div>
            <IconButton mode="plain" size="m" aria-label="Settings" onClick={() => navigate(ROUTES.APP_SETTINGS)}>
              <Settings className="size-6" />
            </IconButton>
          </header>
        )}
        footer={<MemoizedFinishSettingUp />}
      />
    </PullToRefresh>
  )
}
