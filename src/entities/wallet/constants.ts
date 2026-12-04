export const WALLET_STORAGE_KEY = 'wallet-storage'

/**
 * Per in-app wallet: encrypted phrases it had before a re-encryption (see
 * readWalletArchive). CloudStorage keys allow A-Z, a-z, 0-9, _ and -.
 */
export const WALLET_ARCHIVE_PREFIX = 'wallet-archive_'

/**
 * Connected (external) wallets, spec 007. Kept apart from WALLET_STORAGE_KEY
 * so that key keeps the pre-007 format: an older app version (rollback, a
 * cached bundle) requires `encryptedMnemonic` on every entry and would reset
 * and overwrite the whole list if it met a connected wallet there.
 */
export const CONNECTED_WALLETS_STORAGE_KEY = 'wallet-storage-connected'

/** Longest wallet name the switcher accepts (spec 015). */
export const WALLET_NAME_MAX = 24
