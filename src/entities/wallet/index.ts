export { withWallet } from './hocs/withWallet'
export { withWalletAuth } from './hocs/withWalletAuth'
export { useWallet } from './hooks/useWallet'
export { getWallet, useWalletStore } from './model/store'

export type { ExternalWallet, MnemonicWallet, TransactionStatus, Wallet, WalletKind } from './model/types'
export { isExternalWallet, isMnemonicWallet } from './model/types'
export { getPrivateKey, getPrivateKeyFromPasscode } from './model/utils'
