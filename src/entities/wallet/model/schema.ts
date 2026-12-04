import { z } from 'zod'

const balancesSchema = z.object({
  TRX: z.number(),
  USDT: z.number(),
})

/**
 * `kind` (spec 007): where the keys live. Wallets stored before spec 007 have
 * no `kind` and are mnemonic wallets. A mnemonic wallet has
 * `encryptedMnemonic`; an external (connected) wallet never has one.
 */
export const walletKindSchema = z.enum(['mnemonic', 'tronlink', 'walletconnect', 'tokenpocket', 'okx', 'bitget'])

export const walletSchema = z.object({
  name: z.string().optional(),
  address: z.string(),
  publicKey: z.string().optional(),
  path: z.string().optional(),
  balances: balancesSchema,
  kind: walletKindSchema.default('mnemonic'),
  encryptedMnemonic: z.string().optional(),
  /**
   * Blobs this wallet's phrase was encrypted as before a passcode change or a
   * recovery re-encrypted it. Never dropped: an encrypted phrase is only ever
   * added, so no write can lose the last copy that opens.
   */
  previousEncryptedMnemonics: z.array(z.string()).optional(),
  /** WalletConnect: which wallet app holds the session (to reopen it for signing). */
  wcWalletId: z.enum(['trust', 'safepal', 'bitget', 'other']).optional(),
  /** WalletConnect: the peer's own name, as it introduced itself. */
  peerName: z.string().optional(),
})
// No .refine() here: a failed parse of the stored list would reset the store
// and the subscriber would then overwrite CloudStorage with an empty list.
// The kind/mnemonic invariant is enforced in the store (addNewWallet) and by
// isMnemonicWallet() at every use.

export const walletStoreSchema = z.object({
  activeIndex: z.number(),
  addresses: z.array(walletSchema),
})

/** The containers only; entries are parsed one by one (see store.ts). */
export const legacyContainerSchema = z.object({
  activeIndex: z.number(),
  addresses: z.array(z.unknown()),
})

export const connectedContainerSchema = z.object({
  /** The active wallet, by address and kind (it may be a mnemonic one). */
  active: z.object({ address: z.string(), kind: z.string() }).nullable().optional(),
  addresses: z.array(z.unknown()),
  /** Display order of all wallets as `kind:address` (spec 015). Optional: older builds omit it. */
  order: z.array(z.string()).optional(),
})
