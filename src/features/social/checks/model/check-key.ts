// Non-custodial "linkdrop" checks. The sender creates a one-time TRON keypair,
// funds it, and shares a link that carries the PRIVATE KEY in the URL fragment:
//
//   https://<app-origin>/claim.html#k=<64 hex>&app=<t.me Mini App link>
//
// Browsers never send the fragment to the server. The key must never go into
// startapp / start_param: that value is part of initData (sent to our backend
// on every API call) and of the Mini App URL query. See docs/specs/003.
import { TronWeb, utils } from 'tronweb'

const KEY_RE = /^[0-9a-f]{64}$/i

export interface CheckKey {
  privateKey: string
  address: string
}

export function generateCheckKey(): CheckKey {
  const account = utils.accounts.generateAccount()
  return { privateKey: account.privateKey.replace(/^0x/, ''), address: account.address.base58 }
}

export function addressFromKey(privateKey: string): string {
  const address = TronWeb.address.fromPrivateKey(privateKey)
  if (!address)
    throw new Error('Invalid check key')
  return address
}

function appOrigin(): string {
  return (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.replace(/\/$/, '')
    || window.location.origin
}

export function buildCheckLink(privateKey: string): string {
  const params = new URLSearchParams({ k: privateKey })
  const tmaLink = import.meta.env.VITE_APP_SHARE_LINK as string | undefined
  if (tmaLink)
    params.set('app', tmaLink)
  return `${appOrigin()}/claim.html#${params.toString()}`
}

/** Accepts a full check link, a "#k=..." fragment, or the raw 64-hex key. */
export function parseCheckInput(input: string): string | null {
  const text = input.trim()
  if (KEY_RE.test(text))
    return text.toLowerCase()
  const hashIndex = text.indexOf('#')
  if (hashIndex === -1)
    return null
  const key = new URLSearchParams(text.slice(hashIndex + 1)).get('k')
  return key && KEY_RE.test(key) ? key.toLowerCase() : null
}
