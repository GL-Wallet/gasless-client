import { WalletSwitcher } from '@/features/wallet-switcher'

/**
 * The label above the Home balance (owner 2026-12-04, KEEP U7): no wallet pill
 * and no "Total Balance": ALWAYS the active wallet's name with a chevron
 * ("Main ⌄"), even with one wallet. It opens the Wallets sheet (the list,
 * "Add or import wallet", "Connect a wallet"). Hiding the balance stays a tap
 * on the number, never on this label.
 */
export function WalletLabel() {
  return <WalletSwitcher className="!text-ds-text" />
}
