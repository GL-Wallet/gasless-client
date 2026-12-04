export enum ROUTES {
  HOME = '/',
  APP_SETTINGS = '/app-settings',
  WALLET_SETUP = '/wallet-setup',
  WALLET_IMPORT = '/wallet-import',
  WALLET_UPDATE = '/wallet-update',
  WALLET_CUSTOMIZATION = '/wallet-customization',
  WALLET_CREATION_SUCCESS = '/wallet-creation-success',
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

  // Social payments prototype (feature-flagged)
  PAYMENT_REQUEST = '/request',
  /** Pay an incoming payment request (checkout sheet). */
  PAY_REQUEST_PARAMS = '/request/:id',
  CHECKS = '/checks',
  CHECKS_NEW = '/checks/new',
  CLAIM_CHECK = '/claim',
  FIND_BY_USERNAME = '/find-by-username',
}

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
