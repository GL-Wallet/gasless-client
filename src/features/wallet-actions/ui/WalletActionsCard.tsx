import type { PropsWithClassname } from '@/shared/types/react'
import { useWallet } from '@/entities/wallet'
import { ROUTES } from '@/shared/constants/routes'
import { AVAILABLE_TOKENS } from '@/shared/enums/tokens'
import { cn } from '@/shared/lib/utils'

import { Amount } from '@/shared/ui/amount'
import { Button } from '@/shared/ui/button'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'
import { truncateString } from '@/shared/utils/truncateString'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

import { WalletReceiveDrawer } from './WalletReceiveDrawer'

const MemoizedCopyToClipboard = memo(CopyToClipboard)

/**
 * Balance hero (spec 005): USDT balance as the headline number, the address
 * with copy, and one primary action. Receive is primary (a new wallet's first
 * step); Send is secondary. "Get TRX" lives in the More section on Home.
 */
export function WalletActionsCard({ className, loading }: PropsWithClassname<{ loading?: boolean }>) {
  const wallet = useWallet()
  const { t } = useTranslation()

  return (
    <div className={cn('flex w-full flex-col items-center pb-1 pt-4', className)}>
      <p className="text-subhead text-ds-text-secondary">
        {t('wallet.balance.usdt', 'USDT balance')}
      </p>
      <Amount
        size="display"
        className="mt-1 text-ds-text"
        value={loading ? undefined : wallet.balances[AVAILABLE_TOKENS.USDT]}
        token={AVAILABLE_TOKENS.USDT}
        maxDecimals={2}
      />

      <div className="mt-3 flex items-center gap-2 rounded-full bg-ds-fill px-3 py-1.5">
        <span className="tabular font-mono text-footnote text-ds-text-secondary">
          {truncateString(wallet.address, 12)}
        </span>
        <MemoizedCopyToClipboard value={wallet.address} size={4} />
      </div>

      <div className="mt-6 grid w-full grid-cols-2 gap-3">
        <WalletReceiveDrawer
          address={wallet.address}
          trigger={(
            <Button variant="primary" size="lg">
              <ArrowDownLeft />
              {t('wallet.button.receive', 'Receive')}
            </Button>
          )}
        />
        <Button
          variant="secondary"
          size="lg"
          onClick={() => navigate(ROUTES.WALLET_TRANSFER)}
        >
          <ArrowUpRight />
          {t('wallet.button.send')}
        </Button>
      </div>
    </div>
  )
}
