/**
 * Home, Telegram Wallet-style reference screen (spec 005, skill gasless-ui,
 * docs/design/references/tg-wallet-home-*.png): total balance, round actions,
 * one inset card per asset, transaction history sheet.
 * Read-only: balance store, /exchange/info rate, TronGrid history.
 */
import type { ReactNode } from 'react'
import { useWallet } from '@/entities/wallet'
import { WalletReceiveDrawer } from '@/features/wallet-actions'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { listStagger, navigateForward } from '@/shared/lib/motion'
import { haptic } from '@/shared/lib/telegram-haptics'
import { cn } from '@/shared/lib/utils'
import { RoundAction } from '@/shared/ui/round-action'
import { Skeleton } from '@/shared/ui/skeleton'
import { Avatar, ButtonCell, Cell, Subheadline, Text } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { BalanceHeadline, coinTransitionName, HistorySheet, TOKENS, usd, useUsdPrices } from './shared'

function TotalBalance({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const trxUsd = prices.TRX !== undefined ? wallet.balances.TRX * prices.TRX : undefined
  const total = wallet.balances.USDT + (trxUsd ?? 0)

  return (
    <div className="flex flex-col items-center pb-4 pt-8 text-center">
      <Subheadline level="2">{t('wallet.balance.total', 'Total balance')}</Subheadline>
      <BalanceHeadline value={total} loading={loading} />
      {wallet.balances.TRX > 0 && trxUsd === undefined && !prices.isLoading && (
        <Subheadline level="2" className="text-tg-hint">
          {t('wallet.balance.trxUnpriced', 'TRX value not included')}
        </Subheadline>
      )}
    </div>
  )
}

function HomeActions() {
  const wallet = useWallet()
  const { t } = useTranslation()

  return (
    <div className="flex justify-center gap-6 pb-6">
      <RoundAction icon={<ArrowUp />} label={t('wallet.button.send')} onClick={() => navigateForward(ROUTES.WALLET_TRANSFER)} />
      <WalletReceiveDrawer
        address={wallet.address}
        trigger={<RoundAction icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} />}
      />
      <RoundAction
        icon={<ArrowLeftRight />}
        label={t('wallet.button.exchange', 'Exchange')}
        onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)}
      />
    </div>
  )
}

function AssetCards({ loading }: { loading: boolean }) {
  const wallet = useWallet()
  const prices = useUsdPrices()

  return (
    <motion.div className="flex flex-col gap-2.5 pb-6" initial="hidden" animate="show" variants={listStagger.container}>
      {(Object.keys(TOKENS) as AVAILABLE_TOKENS[]).map((token) => {
        const balance = wallet.balances[token]
        const price = prices[token]
        return (
          <motion.div key={token} variants={listStagger.item} whileTap={{ scale: 0.98 }} className="overflow-hidden rounded-2xl bg-tg-section">
            <Cell
              before={<Avatar size={48} src={TOKENS[token].icon} style={coinTransitionName(token)} />}
              subtitle={loading ? <Skeleton className="mt-1 h-4 w-20" /> : `${balance.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${token}`}
              after={loading
                ? <Skeleton className="h-5 w-14" />
                : <Text className="tabular">{price !== undefined ? usd.format(balance * price) : ''}</Text>}
              onClick={() => {
                haptic.impact('light')
                navigateForward(`${ROUTES.TRANSACTIONS}/${token}`)
              }}
            >
              {TOKENS[token].name}
            </Cell>
          </motion.div>
        )
      })}
    </motion.div>
  )
}

export function WalletHome({ loading, header, footer, className }: { loading: boolean, header?: ReactNode, footer?: ReactNode, className?: string }) {
  const wallet = useWallet()
  const { t } = useTranslation()
  return (
    <div className={cn('flex min-h-full w-full flex-col', className)}>
      {header}
      <TotalBalance loading={loading} />
      <HomeActions />
      <AssetCards loading={loading} />
      {footer}
      <HistorySheet
        token={AVAILABLE_TOKENS.USDT}
        walletAddress={wallet.address}
        limit={5}
        footer={(
          <ButtonCell onClick={() => navigateForward(`${ROUTES.TRANSACTIONS}/${AVAILABLE_TOKENS.USDT}`)}>
            {t('wallet.history.seeAll', 'See all')}
          </ButtonCell>
        )}
      />
    </div>
  )
}
