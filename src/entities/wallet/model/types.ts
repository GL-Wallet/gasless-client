import type { z } from 'zod'
import type { walletKindSchema, walletSchema } from './schema'

export type Wallet = z.infer<typeof walletSchema>
export type WalletKind = z.infer<typeof walletKindSchema>

export type MnemonicWallet = Wallet & { kind: 'mnemonic', encryptedMnemonic: string }
export type ExternalWallet = Wallet & { kind: Exclude<WalletKind, 'mnemonic'> }

export function isMnemonicWallet(wallet: Wallet | undefined): wallet is MnemonicWallet {
  return !!wallet && wallet.kind === 'mnemonic' && !!wallet.encryptedMnemonic
}

export function isExternalWallet(wallet: Wallet | undefined): wallet is ExternalWallet {
  return !!wallet && wallet.kind !== 'mnemonic'
}

export type TransactionStatus
  = | 'PENDING'
    | 'SUCCESS'
    | 'EXPIRED'
    | 'FAILED'
    | 'REJECTED'

export type CreateWallet = Omit<Wallet, 'balances' | 'transactions' | 'kind'> & { kind?: WalletKind }
