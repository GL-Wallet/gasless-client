export enum ROUTES {
  HOME = '/',
  APP_SETTINGS = '/app-settings',
  WALLET_SETUP = '/wallet-setup',
  WALLET_IMPORT = '/wallet-import',
  WALLET_UPDATE = '/wallet-update',
  WALLET_CUSTOMIZATION = '/wallet-customization',
  WALLET_CREATION_SUCCESS = '/wallet-creation-success',
  SETUP_CHECKLIST = '/setup-checklist',
  ADD_TO_HOME = '/add-to-home',
  SEED_PHRASE = '/seed-phrase',
  SEED_PHRASE_CONFIRMATION = '/seed-phrase-confirmation',
  PASSCODE_STARTUP = '/passcode-startup',
  PASSCODE_REQUEST = '/passcode-request',
  PASSCODE_SETUP = '/passcode-setup',
  PASSCODE_UPDATE = '/passcode-update',
  WALLET_TRANSFER = '/wallet-transfer',
  WALLET_EXCHANGE = '/wallet-exchange',
  WALLET_TRANSFER_PARAMS = '/wallet-transfer/:token',

  TRANSACTION = '/transaction',
  TRANSACTION_PARAMS = '/transaction/:txid',
  TRANSACTIONS = '/transactions',
  TRANSACTIONS_PARAMS = '/transactions/:token',
  TRANSACTION_RESULT = '/transaction-result',
  TRANSACTION_RESULT_PARAMS = '/transaction-result/:txid',
  TRANSACTION_IN_PROGRESS = '/transaction-in-progress',

  REFERRAL = '/referral',
  ACTIVITY = '/activity',

  BACKUP_MNEMONIC = '/backup-mnemonic',
  BACKUP_PRIVATE_KEY = '/backup-private-key',
  CLOUD_STORAGE_DEBUG = '/cloud-storage-debug',

  BATCH = '/batch',
  BATCH_PARAMS = '/batch/:id',
  CREATE_BATCH = '/create-batch',
  UPDATE_BATCH = '/update-batch',
  UPDATE_BATCH_PARAMS = '/update-batch/:id',
  PREPARE_BATCH = '/prepare-batch',
}

/**
 * Setup routes drawn on Telegram's bg_color (Walt): one continuous surface
 * with the Telegram header and bottom bar. Everything else uses secondary_bg.
 */
export const PLAIN_PAGE_ROUTES: readonly string[] = [
  ROUTES.WALLET_SETUP,
  ROUTES.WALLET_IMPORT,
  ROUTES.SEED_PHRASE,
  ROUTES.SEED_PHRASE_CONFIRMATION,
  ROUTES.PASSCODE_SETUP,
  ROUTES.ADD_TO_HOME,
]

export type ReceiveSource = 'home' | 'empty_state' | 'asset'

/**
 * Receive page. The post-setup Receive route doubles as it; `source` feeds
 * analytics, `token` picks USDT or TRX, `tips=exchange` adds withdrawal tips.
 */
export function receivePath(source: ReceiveSource, opts: { token?: 'USDT' | 'TRX', tips?: 'exchange' } = {}) {
  const params = new URLSearchParams({ source })
  if (opts.token)
    params.set('token', opts.token)
  if (opts.tips)
    params.set('tips', opts.tips)
  return `${ROUTES.WALLET_CREATION_SUCCESS}?${params.toString()}`
}
