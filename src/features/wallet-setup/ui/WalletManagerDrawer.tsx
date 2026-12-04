/* eslint-disable react/no-nested-component-definitions */
import type { Wallet } from '@/entities/wallet'
import { isExternalWallet, useWalletStore } from '@/entities/wallet'

import { Avatar } from '@/shared/ui/avatar'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/shared/ui/drawer'
import { Separator } from '@/shared/ui/separator'
import { Check, ChevronDown, Link2, Wallet2, X } from 'lucide-react'
import React, { memo, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { AddWalletDrawer } from './AddWalletDrawer'

const MemoizedAddWalletDrawer = memo(AddWalletDrawer)

export function WalletManagerDrawer() {
  const [isOpened, setIsOpened] = useState(false)

  const { t } = useTranslation()

  const { walletName, activeIndex, addresses, setActiveWallet }
    = useWalletStore(store => ({
      walletName: store.addresses[store.activeIndex].name,
      activeIndex: store.activeIndex,
      addresses: store.addresses,
      setActiveWallet: store.setActiveWallet,
    }))

  const memoizedWalletName = useMemo(() => walletName, [walletName]) // Memoize walletName

  const handleOpenDrawer = useCallback(() => setIsOpened(true), []) // Memoize the function
  const handleCloseDrawer = () => setIsOpened(false)

  const handleSelectWallet = (idx: number) => {
    handleCloseDrawer()
    setActiveWallet(idx)
  }

  const MemoizedDrawerTrigger = React.memo(
    ({ onClick, walletName }: { onClick: () => void, walletName: string }) => (
      <DrawerTrigger onClick={onClick} className="w-fit rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ds-accent">
        {/* 44 px tall: the minimum tap target. */}
        <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ds-fill-strong px-3.5 text-subhead font-semibold text-ds-text transition-opacity active:opacity-70">
          <Wallet2 className="size-4 text-ds-text-secondary" />
          <span className="max-w-40 truncate">{walletName}</span>
          <ChevronDown className="size-4 text-ds-text-secondary" />
        </span>
      </DrawerTrigger>
    ),
  )

  return (
    <Drawer open={isOpened} onOpenChange={setIsOpened}>
      <MemoizedDrawerTrigger
        onClick={handleOpenDrawer}
        walletName={memoizedWalletName!}
      />

      <DrawerContent className="min-h-[50%] px-4 pb-8">
        <DrawerClose
          className="absolute top-4 right-4"
          asChild
          onClick={handleCloseDrawer}
        >
          <X className="text-muted-foreground" />
        </DrawerClose>

        <DrawerHeader>
          <DrawerTitle>{t('wallet.manager.title')}</DrawerTitle>
        </DrawerHeader>

        <div className="space-y-2 rounded-xl border border-input py-2">
          {addresses.map((wallet, idx) => (
            <WalletItem
              wallet={wallet}
              isActive={activeIndex === idx}
              isLast={idx === addresses.length - 1}
              onClick={() => handleSelectWallet(idx)}
              key={idx}
            />
          ))}
        </div>

        <DrawerFooter className="px-0">
          <MemoizedAddWalletDrawer />
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function WalletItem({
  wallet,
  isActive,
  isLast,
  onClick,
}: {
  wallet: Wallet
  isActive: boolean
  isLast: boolean
  onClick: () => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <div
        className="flex items-center justify-between w-full px-6 py-2"
        onClick={() => onClick()}
      >
        <div className="flex items-center space-x-4">
          <Avatar className="flex items-center justify-center bg-secondary">
            {isExternalWallet(wallet) ? <Link2 className="size-5" /> : <Wallet2 className="size-5" />}
          </Avatar>

          <div className="flex flex-col">
            <span>{wallet.name}</span>
            {/* Spec 007: a connected wallet; its keys are in the wallet app. */}
            {isExternalWallet(wallet) && (
              <span className="text-[11px] text-muted-foreground" data-testid="wallet-item-connected">
                {t('ownWallet.badge.connected', { defaultValue: 'Connected wallet' })}
              </span>
            )}
          </div>
        </div>

        <div className="flex space-x-2">
          {isActive && <Check className="h-4 w-4" />}
        </div>
      </div>
      {!isLast && <Separator />}
    </>
  )
}
