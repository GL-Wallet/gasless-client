/**
 * Sign-in message (spec 007, "Web sign-in"). SIWE-like plain text, signed
 * with TIP-191 v2 (`signMessageV2`). The client refuses to sign a challenge
 * that is not for this site and this address, so a compromised or spoofed
 * API cannot make the wallet sign something else.
 */
export interface SignInMessageFields {
  domain: string
  address: string
  uri: string
  nonce: string
  issuedAt: string
  expirationTime: string
  chainId: string
}

export const SIGN_IN_STATEMENT = 'Sign in to Gasless. This is not a transaction and costs nothing.'

export function buildSignInMessage(f: SignInMessageFields): string {
  return [
    `${f.domain} wants you to sign in with your TRON account:`,
    f.address,
    '',
    SIGN_IN_STATEMENT,
    '',
    `URI: ${f.uri}`,
    `Chain ID: ${f.chainId}`,
    `Nonce: ${f.nonce}`,
    `Issued At: ${f.issuedAt}`,
    `Expiration Time: ${f.expirationTime}`,
  ].join('\n')
}

export function parseSignInMessage(message: string): SignInMessageFields | null {
  const lines = message.split('\n')
  const header = /^(\S+) wants you to sign in with your TRON account:$/.exec(lines[0] ?? '')
  if (!header || lines[2] !== '' || lines[3] !== SIGN_IN_STATEMENT || lines[4] !== '' || lines.length !== 10)
    return null
  const field = (index: number, name: string) => {
    const prefix = `${name}: `
    const line = lines[index] ?? ''
    return line.startsWith(prefix) ? line.slice(prefix.length) : undefined
  }
  const uri = field(5, 'URI')
  const chainId = field(6, 'Chain ID')
  const nonce = field(7, 'Nonce')
  const issuedAt = field(8, 'Issued At')
  const expirationTime = field(9, 'Expiration Time')
  if (!uri || !chainId || !nonce || !issuedAt || !expirationTime)
    return null
  return { domain: header[1], address: lines[1], uri, chainId, nonce, issuedAt, expirationTime }
}

export interface ChallengeCheck {
  expectedDomain: string
  expectedAddress: string
  /** Default: TRON mainnet. */
  expectedChainId?: string
  now?: number
}

export const TRON_MAINNET_CHAIN_ID = '0x2b6653dc'

/** Why a challenge must not be signed, or null when it is fine. */
export function checkChallenge(message: string, check: ChallengeCheck): string | null {
  const fields = parseSignInMessage(message)
  if (!fields)
    return 'Malformed sign-in message'
  if (fields.domain !== check.expectedDomain)
    return `Sign-in message is for ${fields.domain}, not ${check.expectedDomain}`
  if (fields.address !== check.expectedAddress)
    return 'Sign-in message is for another address'
  if (fields.uri !== `https://${check.expectedDomain}`)
    return `Sign-in message URI is ${fields.uri}`
  if (fields.chainId !== (check.expectedChainId ?? TRON_MAINNET_CHAIN_ID))
    return `Sign-in message is for chain ${fields.chainId}`
  if (!/^[A-Z0-9]{16,}$/i.test(fields.nonce))
    return 'Weak nonce'
  const expires = Date.parse(fields.expirationTime)
  const now = check.now ?? Date.now()
  if (!Number.isFinite(expires) || expires <= now || expires - now > 15 * 60 * 1000)
    return 'Sign-in message expiry is invalid'
  return null
}
