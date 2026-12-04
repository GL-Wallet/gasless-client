import { ReceivePage } from '@/pages/(wallet)/receive/ReceivePage'

/**
 * After creation (and import) the next step is funding the wallet, so this
 * route shows Receive instead of a "Congratulations" dead end.
 */
export function WalletCreationSuccessPage() {
  return <ReceivePage fallbackSource="post_create" />
}
