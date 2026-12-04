/**
 * The old wallet drawer is now the wallet switcher (spec 015). The name stays
 * for existing imports; new code imports `WalletSwitcher` from
 * '@/features/wallet-switcher'.
 */
export { WalletSwitcher as WalletManagerDrawer } from '@/features/wallet-switcher/ui/WalletSwitcher'
