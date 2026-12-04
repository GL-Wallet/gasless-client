import type { ReactNode } from 'react'
import { sendPath } from '@/features/wallet-actions/transfer'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact, scanQrCode } from '@/shared/lib/telegram'
import { Tappable } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp, ScanLine } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function Tile({ icon, label, onClick }: { icon: ReactNode, label: string, onClick: () => void }) {
  return (
    <Tappable
      Component="button"
      type="button"
      className="hl-tile outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      onClick={() => {
        hapticImpact('light')
        onClick()
      }}
    >
      <span aria-hidden className="hl-tile-icon">{icon}</span>
      <span className="hl-tile-label">{label}</span>
    </Tappable>
  )
}

/** "tron:T…?amount=" or a bare address: the address part. */
function addressFromQr(text: string) {
  return text.replace(/^tron:/i, '').split(/[?#]/)[0]?.trim() ?? ''
}

/**
 * Walt ref-04 actions: four tiles in one tinted rounded card. Each tile is an
 * icon on an accent circle over a 13 pt label. Scan opens Telegram's QR scanner
 * and lands on Send with the address filled in (the plain Send form when the
 * client has no scanner, e.g. the web).
 */
export function HomeActions({ onSend, onReceive }: { onSend: () => void, onReceive: () => void }) {
  const { t } = useTranslation()
  const scan = async () => {
    try {
      const text = await scanQrCode()
      if (text)
        navigateForward(sendPath({ to: addressFromQr(text) }))
    }
    catch {
      navigateForward(sendPath())
    }
  }
  return (
    <nav aria-label={t('home.actions.label', 'Actions')} className="hl-actions">
      <Tile icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={onSend} />
      <Tile icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
      <Tile icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={onReceive} />
      <Tile icon={<ScanLine />} label={t('home.actions.scan', 'Scan')} onClick={() => void scan()} />
    </nav>
  )
}
