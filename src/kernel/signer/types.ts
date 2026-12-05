import type { SignedTransaction, Transaction } from '@/kernel/tron/model/builders'

export type { SignedTransaction, Transaction }

/**
 * Where the keys live.
 * - mnemonic: the in-app wallet (encrypted phrase in Telegram CloudStorage).
 * - everything else: an external wallet. Gasless never sees its keys; it asks
 *   the wallet to sign and checks what comes back.
 */
export type SignerKind
  = | 'mnemonic'
    | 'tronlink'
    | 'walletconnect'
    | 'tokenpocket'
    | 'okx'
    | 'bitget'

export type ExternalSignerKind = Exclude<SignerKind, 'mnemonic'>

export const EXTERNAL_SIGNER_KINDS: readonly ExternalSignerKind[] = [
  'tronlink',
  'walletconnect',
  'tokenpocket',
  'okx',
  'bitget',
]

export function isExternalKind(kind: string | undefined): kind is ExternalSignerKind {
  return !!kind && (EXTERNAL_SIGNER_KINDS as readonly string[]).includes(kind)
}

/** What the user is approving, shown while the wallet prompt is open. */
export interface SignRequest {
  /** 1-based position in the batch of prompts (1 of 2, 2 of 2). */
  step: number
  total: number
  /** i18n key suffix under `ownWallet.sign.purpose.*`. */
  purpose: 'payment' | 'fee' | 'exchange' | 'trx'
  /** Plain values for the explanation (amount, token, counterparty). */
  amount: number
  token: 'USDT' | 'TRX'
  to: string
}

export interface SignOptions {
  request?: SignRequest
  signal?: AbortSignal
}

/** One tx of a batch and what the user is told about it. */
export interface SignBatchItem {
  tx: Transaction
  request: SignRequest
}

export interface SignBatchOptions {
  signal?: AbortSignal
  /** Called before each prompt with its request, and with undefined when the batch ends. */
  onRequest?: (request: SignRequest | undefined) => void
}

export interface Signer {
  /** Base58 address the signer signs for. Every tx it signs must be owned by it. */
  readonly address: string
  readonly kind: SignerKind
  /** True for wallets outside the app: each signature needs the user's approval there. */
  readonly external: boolean
  /**
   * Signs and returns the signed tx. NEVER broadcasts. External signers
   * return the exact tx that was passed in plus a verified signature, or throw
   * a SignerError.
   */
  signTransaction: (tx: Transaction, options?: SignOptions) => Promise<SignedTransaction>
  /**
   * Signs several txs, in order, all or nothing: the first refusal or failed
   * check throws and nothing is returned. The txs may come from us (today's
   * POST /transfer) or from a server (the /v2 build step returns unsigned
   * txs); either way each is signed exactly as given and verified like
   * signTransaction. NEVER broadcasts.
   */
  signTransactions: (items: SignBatchItem[], options?: SignBatchOptions) => Promise<SignedTransaction[]>
  /** TIP-191 v2 message signature (signMessageV2), when the wallet supports it. */
  signMessage?: (message: string, options?: SignOptions) => Promise<string>
}
