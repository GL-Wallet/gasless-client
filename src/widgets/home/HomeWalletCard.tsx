import type { PropsWithClassname } from '@/shared/types/react'
import { useWallet } from '@/entities/wallet'
import { WalletKindBadge } from '@/features/wallet-connect'
import { ROUTES } from '@/shared/constants/routes'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { CopyToClipboard } from '@/shared/ui/copy-to-clipboard'
import { truncateString } from '@/shared/utils/truncateString'
import { ArrowDownLeft, ArrowDownUp, QrCode, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { navigate } from 'wouter/use-browser-location'

import { receivePath } from './model'

interface Props {
  /** Empty wallet: Receive is the main action, so Send is not filled. */
  isEmpty: boolean
  /** "Get TRX" is promoted by the notice instead, so hide it here. */
  hideGetTrx: boolean
}

export function HomeWalletCard({
  isEmpty,
  hideGetTrx,
  className,
}: PropsWithClassname<Props>) {
  const wallet = useWallet()
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'relative w-full rounded-lg border bg-card/40 dark:bg-card/50 p-4 space-y-3',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <p className="dark:text-muted-foreground">
            {truncateString(wallet.address, 12)}
          </p>
          <WalletKindBadge wallet={wallet} />
        </div>
        <div className="flex items-center gap-3">
          <CopyToClipboard value={wallet.address} />
          <button
            type="button"
            aria-label={t('home.action.receive')}
            onClick={() => navigate(receivePath('home'))}
          >
            <QrCode className="size-5" />
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <Button
          className="w-full"
          variant={isEmpty ? 'outline' : 'default'}
          onClick={() => navigate(ROUTES.WALLET_TRANSFER)}
        >
          <Send className="size-4 mr-2" />
          {t('home.action.send')}
        </Button>
        <Button
          className="w-full"
          variant="outline"
          onClick={() => navigate(receivePath('home'))}
        >
          <ArrowDownLeft className="size-4 mr-2" />
          {t('home.action.receive')}
        </Button>
      </div>

      {!hideGetTrx && !isEmpty && (
        <button
          type="button"
          className="w-full flex items-center justify-center gap-1 text-xs text-muted-foreground"
          onClick={() => navigate(ROUTES.WALLET_EXCHANGE)}
        >
          <ArrowDownUp className="size-3" />
          {t('home.action.getTrx')}
        </button>
      )}
    </div>
  )
}
