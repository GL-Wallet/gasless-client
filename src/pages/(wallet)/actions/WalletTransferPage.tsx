import { SendFlow } from '@/widgets/send'
import { parseToken } from '@/widgets/wallet-home'

/**
 * Send (spec 013): amount-first with a keypad, then the recipient, then a
 * confirm sheet. Batch transfers live in the Send hub, not here.
 * Prefill: `sendPath({ to, label, amount, token })`.
 */
export function WalletTransferPage(props: { token?: string }) {
  return <SendFlow token={parseToken(props.token)} />
}
