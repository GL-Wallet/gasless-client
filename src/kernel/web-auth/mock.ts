/**
 * DEV ONLY: answers the web sign-in endpoints in the browser until the
 * backend implements them (VITE_WEB_AUTH_MOCK=1). Verifies the signature the
 * way the backend must: TIP-191 v2 recovery, one-time nonce, expiry, domain.
 */
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { Trx } from 'tronweb'
import { buildSignInMessage, checkChallenge } from './message'

const challenges = new Map<string, { address: string, message: string, expires: number }>()

function randomId(bytes = 16): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('')
}

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  return Promise.resolve({ data, status, statusText: String(status), headers: {}, config })
}

export function installWebAuthMock(api: AxiosInstance) {
  if (!import.meta.env.DEV)
    return
  api.interceptors.request.use((config) => {
    const url = config.url ?? ''
    if (!url.startsWith('/auth/wallet/'))
      return config
    config.adapter = async (cfg) => {
      const body = typeof cfg.data === 'string' ? JSON.parse(cfg.data) : cfg.data
      if (url === '/auth/wallet/challenge') {
        const now = Date.now()
        const challengeId = randomId()
        const message = buildSignInMessage({
          domain: window.location.host,
          address: body.address,
          uri: window.location.origin,
          chainId: '0x2b6653dc',
          nonce: randomId(12),
          issuedAt: new Date(now).toISOString(),
          expirationTime: new Date(now + 5 * 60 * 1000).toISOString(),
        })
        challenges.set(challengeId, { address: body.address, message, expires: now + 5 * 60 * 1000 })
        return reply(cfg, 200, { challengeId, message, expiresAt: new Date(now + 5 * 60 * 1000).toISOString() })
      }
      if (url === '/auth/wallet/verify') {
        const challenge = challenges.get(body.challengeId)
        challenges.delete(body.challengeId) // one-time
        if (!challenge || challenge.address !== body.address || challenge.expires < Date.now())
          return reply(cfg, 401, { code: 'CHALLENGE_INVALID', message: 'Unknown or expired challenge' })
        if (checkChallenge(challenge.message, { expectedDomain: window.location.host, expectedAddress: body.address }))
          return reply(cfg, 401, { code: 'CHALLENGE_INVALID', message: 'Bad challenge' })
        let recovered = ''
        try {
          recovered = Trx.verifyMessageV2(challenge.message, body.signature)
        }
        catch {}
        if (recovered !== body.address)
          return reply(cfg, 401, { code: 'SIGNATURE_INVALID', message: 'Signature does not match the address' })
        return reply(cfg, 200, {
          token: `mock.${randomId()}`,
          expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
          userId: `wallet:${body.address}`,
        })
      }
      return reply(cfg, 404, { message: 'Not mocked' })
    }
    return config
  })
}
