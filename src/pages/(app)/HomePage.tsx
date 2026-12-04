import { useWallet, useWalletStore } from '@/entities/wallet'
import { FinishSettingUp } from '@/features/app-settings'
import { WalletActionsCard } from '@/features/wallet-actions'
import { WalletAssets } from '@/features/wallet-assets'
import { WalletManagerDrawer } from '@/features/wallet-setup'
import { ROUTES } from '@/shared/constants/routes'
import { Button } from '@/shared/ui/button'
import { Cell, Section } from '@/shared/ui/section'
import { EmptyState } from '@/shared/ui/status'
import { ArrowDownUp, Gift, Layers, Settings, WalletMinimal } from 'lucide-react'
import React, { memo, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'
import { Link } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

const MemoizedFinishSettingUp = React.memo(FinishSettingUp)
const MemoizedWalletAssets = memo(WalletAssets)
const MemoizedWalletManagerDrawer = React.memo(WalletManagerDrawer)

function IconTile({ children, className }: { children: React.ReactNode, className: string }) {
  return (
    <span className={`flex size-8 items-center justify-center rounded-lg text-white [&_svg]:size-[1.125rem] ${className}`}>
      {children}
    </span>
  )
}

export function HomePage() {
  const wallet = useWallet()
  const { t } = useTranslation()
  const fetchWalletBalances = useWalletStore(
    store => store.fetchWalletBalances,
  )
  // UI-only: show skeletons until the first balance fetch settles.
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

  const isEmpty = !isFirstLoad && !wallet.balances.USDT && !wallet.balances.TRX

  return (
    <PullToRefresh onRefresh={handleUpdateBalance} pullingContent="">
      <div className="relative flex h-full w-full flex-col items-center gap-6">
        <header className="grid w-full grid-cols-[2.5rem_1fr_2.5rem] items-center">
          <span />
          <div className="flex justify-center">
            <MemoizedWalletManagerDrawer />
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="Settings">
            <Link href={ROUTES.APP_SETTINGS}>
              <Settings className="text-ds-text-secondary" />
            </Link>
          </Button>
        </header>

        <WalletActionsCard loading={isFirstLoad} />

        {isEmpty && (
          <div className="w-full rounded-xl bg-ds-surface shadow-e1">
            <EmptyState
              icon={WalletMinimal}
              title={t('wallet.empty.title', 'Deposit USDT to start')}
              description={t('wallet.empty.description', 'Tap Receive and send USDT (TRC-20) to your address from an exchange or another wallet.')}
            />
          </div>
        )}

        <MemoizedWalletAssets loading={isFirstLoad} />

        <Section>
          <Cell
            chevron
            before={<IconTile className="bg-[#ff9500]"><ArrowDownUp /></IconTile>}
            title={t('wallet.button.getTrx')}
            onClick={() => navigate(ROUTES.WALLET_EXCHANGE)}
          />
          <Cell
            chevron
            before={<IconTile className="bg-[#34c759]"><Gift /></IconTile>}
            title={t('referral.card.title')}
            subtitle={t('referral.card.description')}
            onClick={() => navigate(ROUTES.REFERRAL)}
          />
          <Cell
            chevron
            before={<IconTile className="bg-[#5856d6]"><Layers /></IconTile>}
            title={t('batch.list.title')}
            onClick={() => navigate(ROUTES.BATCH)}
          />
        </Section>

        <MemoizedFinishSettingUp />
      </div>
    </PullToRefresh>
  )
}
