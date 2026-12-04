export enum ROUTES {
  HOME = '/',
  APP_SETTINGS = '/app-settings',
  SETTINGS_LANGUAGE = '/settings/language',
  SETTINGS_NOTIFICATIONS = '/settings/notifications',
  SETTINGS_SECURITY = '/settings/security',
  SETTINGS_CURRENCY = '/settings/currency',
  SETTINGS_WALLET = '/settings/wallet',
  /** One wallet's own page: rename, backups, remove. :id = encodeURIComponent(walletId). */
  SETTINGS_WALLET_DETAIL = '/settings/wallet/:id',
  WALLET_SETUP = '/wallet-setup',
  WALLET_IMPORT = '/wallet-import',
  WALLET_UPDATE = '/wallet-update',
  WALLET_CUSTOMIZATION = '/wallet-customization',
  WALLET_CREATION_SUCCESS = '/wallet-creation-success',
  CONNECT_WALLET = '/connect-wallet',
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
  REFERRAL_FRIENDS = '/referral/friends',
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
  RECEIVE = '/receive',
  /** Pay an incoming payment request (checkout sheet). */
  PAY_REQUEST_PARAMS = '/request/:id',
  CHECKS = '/checks',
  CHECKS_NEW = '/checks/new',
  CLAIM_CHECK = '/claim',
  FIND_BY_USERNAME = '/find-by-username',
}

/**
 * Setup routes drawn on Telegram's bg_color (Walt): one continuous surface
 * with the Telegram header and bottom bar. Everything else uses secondary_bg.
 */
export const PLAIN_PAGE_ROUTES: readonly string[] = [
  ROUTES.WALLET_IMPORT,
  ROUTES.SEED_PHRASE,
  ROUTES.SEED_PHRASE_CONFIRMATION,
  ROUTES.PASSCODE_SETUP,
  ROUTES.ADD_TO_HOME,
]

export type ReceiveSource = 'home' | 'empty_state' | 'asset'

/**
 * Exchange, optionally preset to a direction. Today only USDT -> TRX exists;
 * the params are read once the form supports both directions (spec 006).
 * Use the preset only where TRX is truly needed (the TRX fee path).
 */
export function exchangePath(opts: { from?: 'USDT' | 'TRX', to?: 'USDT' | 'TRX', amount?: string } = {}) {
  const params = new URLSearchParams()
  if (opts.from)
    params.set('from', opts.from)
  if (opts.to)
    params.set('to', opts.to)
  // A starting amount in the "from" token (Home's "Swap USDT → TRX" for about two transfers).
  if (opts.amount)
    params.set('amount', opts.amount)
  const query = params.toString()
  return query ? `${ROUTES.WALLET_EXCHANGE}?${query}` : ROUTES.WALLET_EXCHANGE
}

/** How the user gets USDT in (the Receive method hub, Walt ref-11). */
export type ReceiveMethod = 'exchange' | 'wallet' | 'friend' | 'buy'

/**
 * Receive. Without a method it opens the method hub ("How do you want to get
 * USDT?"); with one, the address page with that method's steps. `back` is the
 * page the user came from (read here, at the moment of navigating), so "Done"
 * after a deposit returns there. `tips: 'exchange'` is the old name of
 * `method: 'exchange'`.
 */
export function receivePath(source: ReceiveSource, opts: { token?: 'USDT' | 'TRX', tips?: 'exchange', method?: ReceiveMethod, back?: string, depth?: 1 | 2 } = {}) {
  const params = new URLSearchParams({ source })
  const method = opts.method ?? opts.tips
  if (method)
    params.set('method', method)
  if (opts.token)
    params.set('token', opts.token)
  const back = opts.back ?? (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : undefined)
  if (back && !back.startsWith(ROUTES.RECEIVE))
    params.set('back', back)
  // History entries between the origin and the address page (2 when the hub page sits between).
  if (opts.depth === 2)
    params.set('depth', '2')
  return `${ROUTES.RECEIVE}?${params.toString()}`
}
