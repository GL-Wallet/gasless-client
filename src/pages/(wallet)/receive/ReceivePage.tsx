import { useWallet } from '@/entities/wallet'
import { NotificationsPromptCard } from '@/features/notifications'
import { ROUTES } from '@/shared/constants/routes'
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard'
import { track } from '@/shared/lib/analytics'
import { hapticNotify, shareURL, useMainButton } from '@/shared/lib/telegram'
import { InlineStatus } from '@/shared/ui/status'
import { Button, Cell, IconButton, Section } from '@telegram-apps/telegram-ui'
import { Check, CircleCheck, Copy, Share } from 'lucide-react'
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
 * Receive USDT (Telegram Wallet style, spec 005): QR in a white box, the full
 * address with copy and share, the network warning. Copy is the primary action
 * (native MainButton, in-page fallback). Also the step right after a wallet is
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

  const handleCopy = () => {
    if (!wallet)
      return
    void copy(wallet.address, 2000)
    hapticNotify('success')
  }

  const isNativeButton = useMainButton(wallet
    ? { text: isCopied ? t('receive.page.copied') : t('receive.page.copy'), onClick: handleCopy }
    : null)

  if (!wallet)
    return null

  return (
    <div className="flex w-full flex-1 flex-col gap-4">
      <header className="pt-2 text-center">
        {isSetup && (
          <p className="mb-1 inline-flex items-center gap-1 text-subhead text-ds-success">
            <CircleCheck className="size-4" aria-hidden />
            {t(`receive.setup.badge.${source}`)}
          </p>
        )}
        <h1 className="text-title2 text-ds-text">
          {t(isSetup ? 'receive.setup.title' : 'receive.page.title')}
        </h1>
        <p className="mx-auto mt-1 max-w-80 text-subhead text-ds-text-secondary">
          {t('receive.page.lead')}
        </p>
      </header>

      {/* White quiet zone in both themes so the code always scans. */}
      <div className="mx-auto rounded-3xl bg-white p-4 shadow-e1">
        <QRCode value={wallet.address} size={184} aria-label={t('receive.page.qrLabel', 'QR code of your address')} />
      </div>

      <Section>
        <Cell
          multiline
          subhead={t('receive.page.addressLabel', 'Your TRON address')}
          after={(
            <span className="flex">
              <IconButton
                mode="plain"
                size="l"
                aria-label={t(isCopied ? 'receive.page.copied' : 'receive.page.copy')}
                onClick={handleCopy}
              >
                {isCopied ? <Check className="size-5 text-ds-success" /> : <Copy className="size-5" />}
              </IconButton>
              <IconButton
                mode="plain"
                size="l"
                aria-label={t('receive.page.share', 'Share address')}
                onClick={() => shareURL(wallet.address)}
              >
                <Share className="size-5" />
              </IconButton>
            </span>
          )}
        >
          <span className="tabular select-all break-all text-[15px] text-ds-text">{wallet.address}</span>
        </Cell>
      </Section>

      <InlineStatus tone="info" title={t('receive.page.network')}>
        <span className="text-ds-text-secondary">{t('receive.page.feeNote')}</span>
      </InlineStatus>

      <NotificationsPromptCard />

      <div className="mt-auto flex flex-col gap-2">
        {!isNativeButton && (
          <Button mode="filled" size="l" stretched onClick={handleCopy}>
            {t(isCopied ? 'receive.page.copied' : 'receive.page.copy')}
          </Button>
        )}
        {isSetup && (
          <Button
            mode="plain"
            size="l"
            stretched
            onClick={() => {
              window.scrollTo(0, 0)
              navigate(ROUTES.HOME)
            }}
          >
            {t('receive.page.toWallet')}
          </Button>
        )}
      </div>
    </div>
  )
}
