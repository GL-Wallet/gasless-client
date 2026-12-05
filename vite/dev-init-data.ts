/**
 * Vite dev-server plugin: injects validly signed Telegram initData into
 * index.html so the app can run in a normal browser against a local backend.
 *
 * Runs only in `vite serve` and only when DEV_BOT_TOKEN is set. The token is
 * read on the server; it is never put into the client bundle (no VITE_ prefix).
 * The page receives only the signed initData string, built fresh on every page
 * load so auth_date stays current.
 *
 * Signing follows https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *   secret = HMAC_SHA256(key = "WebAppData", message = bot_token)
 *   hash   = hex(HMAC_SHA256(key = secret, message = data_check_string))
 *   data_check_string = sorted "key=value" pairs (hash excluded) joined by "\n"
 *
 * Use a separate dev bot token, never the production bot token: anyone who can
 * load the dev page receives initData the backend will trust. For that reason
 * nothing is injected in tunnel mode (DEV_TUNNEL=1): there, real Telegram
 * supplies initData, and a stranger opening the tunnel URL gets no session.
 * In browser mode the server listens on localhost only.
 */
import type { Plugin } from 'vite'
import { Buffer } from 'node:buffer'
import { createHmac, timingSafeEqual } from 'node:crypto'

export interface DevInitDataEnv {
  DEV_TUNNEL?: string
  DEV_PORT?: string
  /** Fixed hostname of a named Cloudflare tunnel (e.g. gasless-dev.example.com). Tunnel mode only. */
  DEV_TUNNEL_HOST?: string
  DEV_API_PROXY_TARGET?: string
  DEV_BOT_TOKEN?: string
  DEV_TG_USER_ID?: string
  DEV_TG_USERNAME?: string
  DEV_TG_FIRST_NAME?: string
  DEV_TG_LANGUAGE?: string
  DEV_TG_START_PARAM?: string
}

export function signInitData(botToken: string, fields: Record<string, string>): string {
  const dataCheckString = Object.keys(fields)
    .sort()
    .map(key => `${key}=${fields[key]}`)
    .join('\n')
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest()
  const hash = createHmac('sha256', secret).update(dataCheckString).digest('hex')
  return new URLSearchParams({ ...fields, hash }).toString()
}

export function devInitData(env: DevInitDataEnv, isBrowserMode: boolean): Plugin {
  return {
    name: 'gasless:dev-init-data',
    apply: 'serve',
    transformIndexHtml() {
      // Only in browser mode (localhost-only server). Never in classic `npm run dev`,
      // which listens on the LAN, and never in tunnel mode.
      if (!isBrowserMode || !env.DEV_BOT_TOKEN || isTruthy(env.DEV_TUNNEL))
        return []

      const user = {
        id: Number(env.DEV_TG_USER_ID || 99999999),
        first_name: env.DEV_TG_FIRST_NAME || 'Dev',
        username: env.DEV_TG_USERNAME || 'gasless_dev',
        language_code: env.DEV_TG_LANGUAGE || 'en',
        allows_write_to_pm: true,
      }
      const fields: Record<string, string> = {
        auth_date: String(Math.floor(Date.now() / 1000)),
        query_id: `dev-${Date.now()}`,
        user: JSON.stringify(user),
        // Bot API 8.0+ clients send an Ed25519 `signature`; @tma.js/sdk 3.x requires
        // the field. It is part of the HMAC data-check-string like any other field,
        // so the backend's hash check still passes. Its value is a placeholder.
        signature: 'dev-unsigned-ed25519',
      }
      if (env.DEV_TG_START_PARAM)
        fields.start_param = env.DEV_TG_START_PARAM

      const initData = signInitData(env.DEV_BOT_TOKEN, fields)
      return [{
        tag: 'script',
        injectTo: 'head-prepend',
        children: `window.__GASLESS_DEV_INIT_DATA__=${JSON.stringify(initData)};`,
      }]
    },
  }
}

const LOCAL_HOST = /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/

/**
 * Dev-server guard for the /api proxy.
 * - Refuses to start when DEV_API_PROXY_TARGET is not a local or private address,
 *   so dev-signed sessions are never forwarded to a shared or production backend.
 * - In browser mode without a proxy target, answers /api with 502 instead of the
 *   SPA fallback (index.html with 200), which the app would misread as data.
 */
function assertLocal(name: string, value: string) {
  let host: string
  try {
    host = new URL(value).hostname
  }
  catch {
    throw new Error(`${name} is not a valid URL: "${value}". See docs/guides/dev-local.md.`)
  }
  if (!LOCAL_HOST.test(host))
    throw new Error(`${name} must be a local or private address, got "${host}". See docs/guides/dev-local.md.`)
}

export function devApiGuard(env: DevInitDataEnv, isBrowserMode: boolean, apiBaseUrl?: string): Plugin {
  return {
    name: 'gasless:dev-api-guard',
    apply: 'serve',
    configResolved() {
      if (env.DEV_API_PROXY_TARGET)
        assertLocal('DEV_API_PROXY_TARGET', env.DEV_API_PROXY_TARGET)
      // In browser mode the page carries dev-signed initData: it must only talk
      // to the proxy (empty base URL) or a local backend.
      if (isBrowserMode && apiBaseUrl)
        assertLocal('VITE_API_BASE_URL (browser mode)', apiBaseUrl)
    },
    configureServer(server) {
      if (!isBrowserMode || env.DEV_API_PROXY_TARGET)
        return
      server.middlewares.use('/api', (_req, res) => {
        res.statusCode = 502
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify({ message: 'No backend: set DEV_API_PROXY_TARGET in .env.browser.local' }))
      })
    },
  }
}

const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i

export function isTruthy(value?: string): boolean {
  return value === '1' || value?.toLowerCase() === 'true' || value?.toLowerCase() === 'yes'
}

/** Checks Telegram initData (from `Authorization: tma <initData>`) against a bot token. */
export function isValidInitData(raw: string, botToken: string): boolean {
  const params = new URLSearchParams(raw)
  const hash = params.get('hash')
  if (!hash)
    return false
  params.delete('hash')
  const dataCheckString = Array.from(params.keys()).sort().map(k => `${k}=${params.get(k)}`).join('\n')
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest()
  const expected = createHmac('sha256', secret).update(dataCheckString).digest('hex')
  return expected.length === hash.length && timingSafeEqual(Buffer.from(expected), Buffer.from(hash))
}

/**
 * Dev-server access control (Vite 5 skips its own Host check when HTTPS is on).
 * - Host allowlist: loopback always; tunnel suffixes in tunnel mode; `.local` and
 *   private IPs in classic mode (LAN phones).
 * - Blocks `/__open-in-editor` (launch-editor issues in Vite 5).
 * - Tunnel mode: `/api` requires initData signed with DEV_BOT_TOKEN, so strangers
 *   with the tunnel URL cannot call the local backend.
 */
export function devAccessGuard(env: DevInitDataEnv, opts: { isBrowserMode: boolean, isTunnel: boolean }): Plugin {
  const tunnelHost = /\.(?:trycloudflare\.com|ngrok-free\.app)$/i
  const namedTunnelHost = env.DEV_TUNNEL_HOST?.trim().toLowerCase()
  const lanHost = /^(?:[\w-]+\.local|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?::\d+)?$/i
  return {
    name: 'gasless:dev-access-guard',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // HTTP/2 (Vite HTTPS) carries the host in :authority, not Host.
        const host = String(req.headers.host ?? req.headers[':authority'] ?? '')
        const hostname = host.replace(/:\d+$/, '')
        const allowed = LOOPBACK_HOST.test(host)
          || (opts.isTunnel && (tunnelHost.test(hostname) || (!!namedTunnelHost && hostname.toLowerCase() === namedTunnelHost)))
          || (!opts.isBrowserMode && !opts.isTunnel && lanHost.test(host))
        if (!allowed) {
          res.statusCode = 403
          res.end('Host not allowed by dev server (see docs/guides/testing-in-telegram.md)')
          return
        }
        if (req.url?.startsWith('/__open-in-editor')) {
          res.statusCode = 403
          res.end('Disabled')
          return
        }
        if (opts.isTunnel && req.url?.startsWith('/api')) {
          const auth = req.headers.authorization ?? ''
          const raw = auth.startsWith('tma ') ? auth.slice(4) : ''
          if (!env.DEV_BOT_TOKEN || !raw || !isValidInitData(raw, env.DEV_BOT_TOKEN)) {
            res.statusCode = 401
            res.end('Tunnel /api requires Telegram initData signed by the dev bot')
            return
          }
        }
        next()
      })
    },
  }
}
