/** Which Receive screen a /receive URL shows. */
export type ReceiveScreen = 'hub' | 'exchange' | 'address' | 'buy'

/**
 * Each way in has its own screen (owner 2026-12-04): no method = the hub;
 * exchange = the step guide; wallet and friend = the address with QR; buy = the
 * Buy USDT screen.
 *
 * `method=buy` always opens `BuyUsdtPage`: whether a card purchase is actually
 * possible is a server answer (`GET /buy/config`), discovered at runtime, so it
 * cannot be decided from the URL. The page renders the old "coming soon" body
 * itself when no provider (and no `VITE_BUY_URL` link) is configured, which
 * keeps the routing honest without a second screen or a flash of the wrong one.
 * `buyLink` stays in the signature (the caller still passes `LINKS.buy`) because
 * it is exactly what the page falls back to; the routing itself no longer reads it.
 */
export function receiveScreen(method: string | null, _buyLink?: string): ReceiveScreen {
  if (!method)
    return 'hub'
  if (method === 'exchange')
    return 'exchange'
  if (method === 'buy')
    return 'buy'
  return 'address'
}
