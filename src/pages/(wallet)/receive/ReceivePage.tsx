import { useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { track } from '@/shared/lib/analytics'
import { Button } from '@/shared/ui/button'
import { CheckCheck, CircleCheck, Copy, Info } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import QRCode from 'react-qr-code'
import { useSearch } from 'wouter'
import { navigate } from 'wouter/use-browser-location'

export type ReceiveSource = 'post_create' | 'post_import' | 'home' | 'empty_state' | 'asset'

const SOURCES: ReceiveSource[] = ['post_create', 'post_import', 'home', 'empty_state', 'asset']

function useReceiveSource(fallback: ReceiveSource): ReceiveSource {
  const value = new URLSearchParams(useSearch()).get('source')
  return SOURCES.find(s => s === value) ?? fallback
}

/**
 * Receive USDT: address, QR, copy. Also the step right after a wallet is
 * created or imported, so the first thing a new user does is fund it.
 */
export function ReceivePage({ fallbackSource = 'home' }: { fallbackSource?: ReceiveSource }) {
  const wallet = useWallet()
  const source = useReceiveSource(fallbackSource)
  const isSetup = source === 'post_create' || source === 'post_import'
  const { copy, isCopied } = useCopyToClipboard()
  const { t } = useTranslation()

  useEffect(() => {
    track('receive_viewed', { source })
  }, [source])

  useEffect(() => {
    if (!wallet)
      navigate(ROUTES.WALLET_SETUP, { replace: true })
  }, [wallet])

  if (!wallet)
    return null

  return (
    <div className="flex-1 flex flex-col justify-between items-center space-y-4">
      <header className="w-full text-center space-y-1">
        {isSetup && (
          <p className="inline-flex items-center gap-1 text-sm text-green-600">
            <CircleCheck className="size-4" />
            {t(`receive.setup.badge.${source}`)}
          </p>
        )}
        <h1 className="text-xl font-semibold">
          {t(isSetup ? 'receive.setup.title' : 'receive.page.title')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('receive.page.lead')}
        </p>
      </header>

      <div className="flex flex-col items-center space-y-3 w-full">
        {/* White quiet zone so the code scans in the dark theme too. */}
        <div className="rounded-lg bg-white p-3">
          <QRCode value={wallet.address} size={160} />
        </div>
        <p className="w-full text-center font-mono text-sm break-all px-2">
          {wallet.address}
        </p>
      </div>

      <div className="w-full flex gap-2 rounded-lg border p-3 text-[13px]">
        <Info className="size-4 shrink-0 mt-0.5 text-muted-foreground" />
        <div className="space-y-1">
          <p>{t('receive.page.network')}</p>
          <p className="text-muted-foreground">{t('receive.page.feeNote')}</p>
        </div>
      </div>

      <NotificationsPromptCard className="w-full" />

      <div className="w-full space-y-2">
        <Button className="w-full" onClick={() => copy(wallet.address, 2000)}>
          {isCopied
            ? <CheckCheck className="size-5 mr-2" />
            : <Copy className="size-5 mr-2" />}
          {t(isCopied ? 'receive.page.copied' : 'receive.page.copy')}
        </Button>
        <Button
          className="w-full"
          variant="ghost"
          onClick={() => {
            window.scrollTo(0, 0)
            navigate(ROUTES.HOME)
          }}
        >
          {t('receive.page.toWallet')}
        </Button>
      </div>
    </div>
  )
}
