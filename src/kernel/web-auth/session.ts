import type { AxiosInstance } from 'axios'
import type { Signer } from '@/kernel/signer'
import { SignerError } from '@/kernel/signer'
import { isTelegramRuntime } from '@/shared/lib/runtime'
import { storageSetJson } from '@/shared/lib/safe-storage'
import { checkChallenge } from './message'

/**
 * Web sign-in with a wallet signature (spec 007). Behind VITE_WEB_AUTH=1;
 * the backend endpoints do not exist yet, so VITE_WEB_AUTH_MOCK=1 (dev only)
 * answers them in the browser (mock.ts).
 *
 * POST /auth/wallet/challenge { address }               -> { challengeId, message, expiresAt }
 * POST /auth/wallet/verify    { challengeId, address, signature } -> { token, expiresAt, userId }
 * Then every request carries `Authorization: Wallet <token>`.
 */
export function isWebAuthEnabled(): boolean {
  return import.meta.env.VITE_WEB_AUTH === '1'
}

const SESSION_KEY = 'gasless-web-session'

export interface WebSession {
  token: string
  address: string
  expiresAt: string
  userId?: string
}

export function getWebSession(): WebSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw)
      return null
    const session = JSON.parse(raw) as WebSession
    if (!session.token || Date.parse(session.expiresAt) <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  }
  catch {
    return null
  }
}

export function clearWebSession() {
  localStorage.removeItem(SESSION_KEY)
}

interface ChallengeResponse { challengeId: string, message: string, expiresAt: string }
interface VerifyResponse { token: string, expiresAt: string, userId?: string }

export async function signInWithWallet(api: AxiosInstance, signer: Signer): Promise<WebSession> {
  if (!signer.signMessage)
    throw new SignerError('WALLET_UNSUPPORTED', 'This wallet cannot sign messages')
  const { data: challenge } = await api.post<ChallengeResponse>('/auth/wallet/challenge', { address: signer.address })

  // Never sign a challenge that is not for this site and this address.
  const problem = checkChallenge(challenge.message, {
    expectedDomain: window.location.host,
    expectedAddress: signer.address,
  })
  if (problem)
    throw new Error(`Refusing to sign: ${problem}`)

  const signature = await signer.signMessage(challenge.message)
  const { data } = await api.post<VerifyResponse>('/auth/wallet/verify', {
    challengeId: challenge.challengeId,
    address: signer.address,
    signature,
  })
  const session: WebSession = { token: data.token, expiresAt: data.expiresAt, userId: data.userId, address: signer.address }
  // Storage full or blocked: the session still works until the page reloads.
  storageSetJson('local', SESSION_KEY, session)
  return session
}

/**
 * Adds `Authorization: Wallet <token>` outside Telegram when a session exists
 * for the active wallet. A session of another (removed / switched) wallet is
 * never sent.
 */
export function installWebAuthHeader(api: AxiosInstance, getActiveAddress: () => string | undefined) {
  api.interceptors.request.use((config) => {
    if (isTelegramRuntime())
      return config
    const session = getWebSession()
    if (session && session.address === getActiveAddress())
      config.headers.set('Authorization', `Wallet ${session.token}`)
    else
      config.headers.delete('Authorization')
    return config
  })
}
