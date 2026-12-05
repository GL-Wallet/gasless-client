import { useSearch } from 'wouter'
import { LINKS } from '@/shared/config/links'
import { BuyUsdtPage } from './BuyUsdtPage'
import { ReceiveMethodsPage } from './ReceiveMethodsPage'
import { ReceivePage } from './ReceivePage'
import { receiveScreen } from './screen'

/**
 * /receive: the method hub, or (with `?method=`) that way in's own screen:
 * the exchange step guide or the address and QR (both ReceivePage, which
 * keeps the live deposit watch), or Buy USDT (a real card on-ramp, which shows
 * the old "coming soon" body itself when no provider is configured). A request
 * link has its own route (/request).
 */
export function ReceiveEntry() {
  const screen = receiveScreen(new URLSearchParams(useSearch()).get('method'), LINKS.buy)
  if (screen === 'hub')
    return <ReceiveMethodsPage />
  if (screen === 'buy')
    return <BuyUsdtPage />
  return <ReceivePage />
}
