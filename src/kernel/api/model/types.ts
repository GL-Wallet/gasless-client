export interface TransferInfoResponse {
  address: string
  fee: number
  optimization: boolean
  /** Signed fee quote (spec 009 §3): send it back with the transfer. */
  quoteId?: string
  /** ISO time; fetch a new quote after it. */
  quoteExpiresAt?: string
  feeSource?: 'live' | 'cached' | 'fallback'
}

export interface FeeDepositAddressResponse {
  network: string
  asset: string
  address: string
}

export interface ExchangeInfoResponse {
  rate: number
  minAmount: number
  fee: number
  balance: number
  optimization: boolean
}

export interface ExchangeResponse {
  /** TRX payout txid. */
  txid: string
  usdtTxid?: string
  operationId?: string
  replayed?: boolean
  /** 202: the outcome is not known yet (same contract as /transfer). */
  status?: 'PENDING'
}

/**
 * POST /transfer: 201 `{message, transactionId, feeTxHash, usdtTxHash, txid, operationId}`
 * (a replay adds `replayed`), or 202 `{status:'PENDING', code:'OUTCOME_UNKNOWN', txid, statusUrl}`.
 */
export interface TransferResponse {
  txid: string
  message?: string
  transactionId?: string
  usdtTxHash?: string
  feeTxHash?: string
  operationId?: string
  replayed?: boolean
  status?: 'PENDING'
  code?: string
  statusUrl?: string
}

/** GET /transfer/status/:txid (spec 009 §3). */
export interface TransferStatusResponse {
  txid: string
  kind: 'TRANSFER' | 'TRANSFER_FEE' | 'EXCHANGE' | 'BATCH_ITEM' | 'BATCH_FEE'
  state: 'SUCCESS' | 'FAILED' | 'PENDING' | 'NOT_SENT'
  final: boolean
  chainReadable?: boolean
  chainResult?: string
  expiresAt?: string
  payout?: { state: 'PAID' | 'PENDING' | 'NONE' | 'REVIEW', txid?: string }
  checkedAt?: string
}

export interface ClaimRewardResponse {
  txid: string
  amount: number
}
