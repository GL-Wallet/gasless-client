import type { ReactNode } from 'react'
import { ROUTES } from '@/shared/constants/routes'
import { navigateForward } from '@/shared/lib/motion'
import { hapticImpact } from '@/shared/lib/telegram'
import { Tappable } from '@telegram-apps/telegram-ui'
import { ArrowDown, ArrowLeftRight, ArrowUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'

function Action({ icon, label, onClick }: { icon: ReactNode, label: string, onClick: () => void }) {
  return (
    <Tappable
      Component="button"
      type="button"
      className="hl-action outline-none focus-visible:ring-2 focus-visible:ring-ds-accent"
      onClick={() => {
        hapticImpact('light')
        onClick()
      }}
    >
      <span aria-hidden className="hl-action-icon">{icon}</span>
      <span className="hl-action-label">{label}</span>
    </Tappable>
  )
}

/**
 * Telegram Wallet home actions (owner reference tg-wallet-home-*.png): three bare
 * accent circles with white glyphs straight on the page, a 15 pt accent label
 * under each, spread evenly. Scan lives in the Send hub ("Paste or scan").
 */
export function HomeActions({ onSend, onReceive }: { onSend: () => void, onReceive: () => void }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('home.actions.label', 'Actions')} className="hl-actions">
      <Action icon={<ArrowUp />} label={t('wallet.button.send', 'Send')} onClick={onSend} />
      <Action icon={<ArrowLeftRight />} label={t('wallet.button.exchange', 'Exchange')} onClick={() => navigateForward(ROUTES.WALLET_EXCHANGE)} />
      <Action icon={<ArrowDown />} label={t('wallet.button.receive', 'Receive')} onClick={onReceive} />
    </nav>
  )
}
