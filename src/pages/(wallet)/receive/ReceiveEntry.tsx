import { useSearch } from 'wouter'
import { LINKS } from '@/shared/config/links'
import { BuySoonPage } from './BuySoonPage'
import { ReceiveMethodsPage } from './ReceiveMethodsPage'
import { ReceivePage } from './ReceivePage'
import { receiveScreen } from './screen'

/**
 * /receive: the method hub, or (with `?method=`) that way in's own screen:
 * the exchange step guide or the address and QR (both ReceivePage, which
 * keeps the live deposit watch), or "Buy USDT" (coming soon while no provider
 * link is configured). A request link has its own route (/request).
 */
export function ReceiveEntry() {
  const screen = receiveScreen(new URLSearchParams(useSearch()).get('method'), LINKS.buy)
  if (screen === 'hub')
    return <ReceiveMethodsPage />
  if (screen === 'buy-soon')
    return <BuySoonPage />
  return <ReceivePage />
}
