/**
 * Errors of the signing step. All of them are raised BEFORE anything is sent
 * to the backend or the network, so a flow that fails with one of these may
 * report "failed / nothing was sent". Codes surface in ErrorState as the
 * error code (see getErrorInfo).
 */
export type SignerErrorCode
  /** The user declined in the wallet. */
  = | 'WALLET_REJECTED'
  /** The wallet returned a different transaction (txID / raw_data changed). */
    | 'WALLET_ALTERED_TX'
  /** The signature is not from the connected address (wrong account, multisig, garbage). */
    | 'WALLET_WRONG_SIGNER'
  /** The tx is about to expire (slow approval); build and sign again. */
    | 'WALLET_TX_EXPIRING'
  /** No answer from the wallet in time. */
    | 'WALLET_TIMEOUT'
  /** The user pressed Cancel in our app. */
    | 'WALLET_CANCELLED'
  /** The wallet is not connected (session expired, extension locked, other account). */
    | 'WALLET_NOT_CONNECTED'
  /** The wallet cannot do this (e.g. no signMessage). */
    | 'WALLET_UNSUPPORTED'
  /** Anything else the wallet threw. */
    | 'WALLET_ERROR'

export class SignerError extends Error {
  readonly code: SignerErrorCode
  readonly cause?: unknown

  constructor(code: SignerErrorCode, message: string, cause?: unknown) {
    super(message)
    this.name = 'SignerError'
    this.code = code
    this.cause = cause
  }
}

export function isSignerError(error: unknown): error is SignerError {
  return error instanceof SignerError
    || (typeof error === 'object' && error !== null && (error as { name?: string }).name === 'SignerError')
}

const REJECT_PATTERN = /reject|denied|declin|cancel|user (?:closed|refused)|4001/i

/** Maps whatever a wallet adapter threw to a SignerError. */
export function toSignerError(error: unknown): SignerError {
  if (isSignerError(error))
    return error
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Wallet error'
  const name = (error as { name?: string } | null)?.name ?? ''
  if (name === 'WalletDisconnectedError' || name === 'WalletNotFoundError')
    return new SignerError('WALLET_NOT_CONNECTED', message, error)
  if (REJECT_PATTERN.test(message))
    return new SignerError('WALLET_REJECTED', message, error)
  return new SignerError('WALLET_ERROR', message, error)
}

/** Error code for UI and analytics: SignerError code, else WALLET_ERROR. */
export function getErrorCode(error: unknown): SignerErrorCode {
  return toSignerError(error).code
}
