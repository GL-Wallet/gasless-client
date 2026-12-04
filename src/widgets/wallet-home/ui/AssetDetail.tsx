/**
 * Asset detail, Telegram Wallet-style (docs/design/references/tg-wallet-asset-light.png):
 * big coin icon (shared element from the Home row), "<Token> balance", USD
 * headline with the token amount below, round actions, history sheet.
 */
import { useWallet } from '@/entities/wallet'
import { WalletReceiveDrawer } from '@/features/wallet-actions'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { navigateForward } from '@/shared/lib/motion'
import { RoundAction } from '@/shared/ui/round-action'
import { Subheadline } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BalanceHeadline, coinTransitionName, FlowAmount, HistorySheet, TOKENS, useUsdPrices } from './shared'

export function AssetDetail({ token: rawToken }: { token: string }) {
  const token = (rawToken.toUpperCase() in TOKENS ? rawToken.toUpperCase() : AVAILABLE_TOKENS.USDT) as AVAILABLE_TOKENS
  const wallet = useWallet()
  const { t } = useTranslation()
  const prices = useUsdPrices()
  const balance = wallet.balances[token]
  const price = prices[token]

  return (
    <div className="flex min-h-full w-full flex-col">
      <div className="flex flex-col items-center pb-5 pt-6 text-center">
        <img src={TOKENS[token].icon} alt="" className="size-24 rounded-full" style={coinTransitionName(token)} />
        <Subheadline level="1" className="mt-4">
          {t('wallet.asset.balance', { defaultValue: '{{name}} balance', name: TOKENS[token].name })}
        </Subheadline>
        {price !== undefined || prices.isLoading
          ? <BalanceHeadline size="l" value={price !== undefined ? balance * price : undefined} loading={prices.isLoading} />
          : <span className="h-2" />}
        <FlowAmount
          value={balance}
          suffix={token}
          className={price !== undefined || prices.isLoading ? 'text-[17px] text-tg-hint' : 'text-[44px] font-bold leading-[52px]'}
        />
      </div>

      <div className="flex justify-center gap-3 pb-6">
        <RoundAction icon={<ArrowUp />} label={t('wallet.button.send')} onClick={() => navigateForward(`${ROUTES.WALLET_TRANSFER}/${token}`)} />
        <WalletReceiveDrawer
          address={wallet.address}
          trigger={<RoundAction icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} />}
        />
        {token === AVAILABLE_TOKENS.TRX
          ? <RoundAction icon={<Plus />} label={t('wallet.button.buy', 'Buy')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
          : <RoundAction icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />}
      </div>

      <HistorySheet token={token} walletAddress={wallet.address} limit={30} />
    </div>
  )
}
