/** Which Receive screen a /receive URL shows. */
export type ReceiveScreen = 'hub' | 'exchange' | 'address' | 'buy-soon' | 'buy'

/**
 * Each way in has its own screen (owner 2026-12-04): no method = the hub;
 * exchange = the step guide; wallet and friend = the address with QR; buy =
 * "coming soon" until a provider link is configured, then the buy steps.
 */
export function receiveScreen(method: string | null, buyLink: string | undefined): ReceiveScreen {
  if (!method)
    return 'hub'
  if (method === 'exchange')
    return 'exchange'
  if (method === 'buy')
    return buyLink ? 'buy' : 'buy-soon'
  return 'address'
}
