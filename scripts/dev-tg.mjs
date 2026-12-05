#!/usr/bin/env node
/**
 * `npm run dev:tg`: open the local dev server inside real Telegram through your DEV bot.
 *
 * 1. Checks DEV_BOT_TOKEN with getMe and refuses production bots (DEV_FORBIDDEN_BOT_USERNAMES).
 * 2. Starts Vite in tunnel mode (`--mode browser`, DEV_TUNNEL=1).
 * 3. Starts cloudflared (quick tunnel, or a named tunnel when DEV_TUNNEL_NAME + DEV_TUNNEL_HOST are
 *    set), or uses DEV_TUNNEL_URL from a tunnel you run yourself (ngrok, ...).
 * 4. Points the dev bot's menu button at the tunnel (setChatMenuButton) and prints the t.me link.
 * 5. On Ctrl+C resets that menu button to the default and stops everything.
 *
 * `--local` (npm run dev:tg:local): no tunnel. Serves https://127.0.0.1:<port> with an mkcert
 * certificate trusted by this computer, so Telegram Desktop / macOS / Web on THIS computer can open
 * it. Phones can't reach 127.0.0.1: use the tunnel mode for them.
 *
 * Only the DEV bot is ever touched. The token is read from .env.browser.local, never printed.
 * See openspec/specs/dev-experience/spec.md.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'
import process from 'node:process'
import { loadEnv } from 'vite'

const root = resolve(import.meta.dirname, '..')
const env = { ...loadEnv('browser', root, ['DEV_', 'VITE_']) }
const truthy = v => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').trim().toLowerCase())
const children = []
// True from the moment setChatMenuButton is SENT, so an interrupt mid-call still resets it.
let menuSet = false
let stopping = false
class BotApiError extends Error {}
const log = msg => console.log(`[dev:tg] ${msg}`)
function killChildren() {
  for (const child of children) {
    if (child.exitCode === null)
      child.kill('SIGINT')
  }
}
function fail(msg) {
  console.error(`\n[dev:tg] ${msg}\n`)
  if (!menuSet) {
    killChildren()
    process.exit(1)
  }
  shutdown(1)
}

const token = (env.DEV_BOT_TOKEN ?? '').trim()
const testEnv = truthy(env.DEV_TG_TEST_ENV)
const apiRoot = (env.DEV_TG_API_ROOT || 'https://api.telegram.org').replace(/\/+$/, '')
try {
  if (!/^https?:$/.test(new URL(apiRoot).protocol))
    throw new Error('bad scheme')
}
catch {
  fail('DEV_TG_API_ROOT must be an http(s) URL.')
}
const menuChatId = (env.DEV_TG_MENU_CHAT_ID ?? '').trim()
if (menuChatId && !/^-?\d+$/.test(menuChatId))
  fail('DEV_TG_MENU_CHAT_ID must be a numeric Telegram user id (or empty).')
const menuScope = menuChatId ? { chat_id: Number(menuChatId) } : {}
const port = Number(env.DEV_PORT) || 5173
const local = process.argv.includes('--local')
const certDir = resolve(root, '.dev-certs')
const certFile = resolve(certDir, 'cert.pem')
const keyFile = resolve(certDir, 'key.pem')

async function botApi(method, body) {
  // The URL contains the token: never log it, and never surface fetch's own error text (it can quote the URL).
  let res
  try {
    res = await fetch(`${apiRoot}/bot${token}${testEnv ? '/test' : ''}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(15_000),
    })
  }
  catch (error) {
    throw new BotApiError(`${method}: network error (${error?.name ?? 'Error'})`)
  }
  const data = await res.json().catch(() => ({}))
  if (!data.ok)
    throw new BotApiError(`${method}: ${data.description ?? `HTTP ${res.status}`}`)
  return data.result
}

async function resetMenu() {
  if (!menuSet || truthy(env.DEV_TG_KEEP_MENU))
    return
  menuSet = false
  try {
    await botApi('setChatMenuButton', { ...menuScope, menu_button: { type: 'default' } })
    log('menu button reset to default.')
  }
  catch (error) {
    log(`could not reset the menu button: ${error.message}`)
  }
}

async function shutdown(code = 0) {
  if (stopping) {
    // Second Ctrl+C while the reset is in flight: exit now.
    killChildren()
    process.exit(code)
  }
  stopping = true
  await resetMenu()
  killChildren()
  process.exit(code)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

// --- 1. Dev bot ---------------------------------------------------------------------------
if (!token)
  fail('DEV_BOT_TOKEN is empty. Put your DEV bot token in .env.browser.local (see .env.browser.example).')
let me
try {
  me = await botApi('getMe')
}
catch (error) {
  fail(`Telegram rejected DEV_BOT_TOKEN${testEnv ? ' on the TEST server' : ''} (${error.message}).`)
}
// GaslessWalletBot (production) is always refused; the variable only adds names.
const forbidden = `GaslessWalletBot,${env.DEV_FORBIDDEN_BOT_USERNAMES ?? ''}`
  .split(',')
  .map(s => s.trim().toLowerCase())
  .filter(Boolean)
if (forbidden.includes(String(me.username).toLowerCase()))
  fail(`@${me.username} is a production bot (DEV_FORBIDDEN_BOT_USERNAMES). Use a dev bot.`)
log(`dev bot: @${me.username}${testEnv ? ' (Telegram test server)' : ''}`)
if (!env.DEV_API_PROXY_TARGET)
  log('DEV_API_PROXY_TARGET is empty: /api will answer 502 (UI only). Start the backend with `npm run dev:safe`.')

// --- 1b. Local certificate (--local) ---------------------------------------------------------
if (local && !(existsSync(certFile) && existsSync(keyFile))) {
  if (spawnSync('mkcert', ['-help'], { stdio: 'ignore' }).status !== 0)
    fail('mkcert not found. Run once: brew install mkcert && mkcert -install')
  mkdirSync(certDir, { recursive: true })
  const made = spawnSync('mkcert', ['-cert-file', certFile, '-key-file', keyFile, '127.0.0.1', 'localhost', '::1'], { stdio: 'inherit' })
  if (made.status !== 0)
    fail('mkcert could not create the certificate. Did you run `mkcert -install` once?')
}

// --- 2. Vite --------------------------------------------------------------------------------
const vite = spawn(resolve(root, 'node_modules/.bin/vite'), ['--mode', 'browser'], {
  cwd: root,
  // node_modules/.bin on PATH as under `npm run` (the cache-buster plugin spawns its own bin).
  env: {
    ...process.env,
    ...(local ? { DEV_LOCAL_TG: '1', DEV_TLS_CERT: certFile, DEV_TLS_KEY: keyFile } : { DEV_TUNNEL: '1' }),
    PATH: `${resolve(root, 'node_modules/.bin')}:${process.env.PATH}`,
  },
  stdio: 'inherit',
})
children.push(vite)
vite.on('exit', code => !stopping && fail(`vite exited (${code}).`))

// --- 3. Tunnel ------------------------------------------------------------------------------
async function startTunnel() {
  if (env.DEV_TUNNEL_URL)
    return env.DEV_TUNNEL_URL.trim().replace(/\/+$/, '')

  if (spawnSync('cloudflared', ['--version'], { stdio: 'ignore' }).status !== 0)
    fail('cloudflared not found. Install it: brew install cloudflared (or set DEV_TUNNEL_URL to your own tunnel).')

  const named = (env.DEV_TUNNEL_NAME ?? '').trim()
  const host = (env.DEV_TUNNEL_HOST ?? '').trim()
  if (named && !host)
    fail('DEV_TUNNEL_NAME needs DEV_TUNNEL_HOST (the hostname routed to that tunnel).')
  if (!named && existsSync(resolve(homedir(), '.cloudflared/config.yml')))
    log('~/.cloudflared/config.yml exists: cloudflared may refuse quick tunnels. Use DEV_TUNNEL_NAME/DEV_TUNNEL_HOST, or move the file.')
  const origin = ['--url', `https://localhost:${port}`, '--no-tls-verify']
  const args = named ? ['tunnel', ...origin, 'run', named] : ['tunnel', ...origin]
  const cf = spawn('cloudflared', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(cf)
  cf.on('exit', code => !stopping && fail(`cloudflared exited (${code}).`))
  if (named)
    return `https://${host}`

  return await new Promise((resolveUrl, reject) => {
    const timer = setTimeout(() => reject(new Error('no trycloudflare URL within 60 s')), 60_000)
    let buffer = ''
    const onData = (chunk) => {
      buffer = (buffer + String(chunk)).slice(-8192)
      // Skip api.trycloudflare.com (quoted in cloudflared's own error lines).
      const match = [...buffer.matchAll(/https:\/\/([a-z0-9-]+)\.trycloudflare\.com/gi)].find(m => m[1].toLowerCase() !== 'api')
      if (match) {
        clearTimeout(timer)
        resolveUrl(match[0])
      }
    }
    cf.stdout.on('data', onData)
    cf.stderr.on('data', onData)
  })
}

async function waitReachable(url) {
  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5_000) })
      if (res.status < 500)
        return true
    }
    catch {}
    await new Promise(r => setTimeout(r, 2_000))
  }
  return false
}

let url
try {
  url = local ? `https://127.0.0.1:${port}` : await startTunnel()
}
catch (error) {
  fail(`tunnel failed: ${error.message}`)
}
log(local ? `local: ${url} (Telegram Desktop / macOS / Web on this computer only)` : `tunnel: ${url}`)
if (!local && !await waitReachable(url))
  log('tunnel not reachable yet (DNS can lag). Setting the menu button anyway.')

// --- 4. Menu button -------------------------------------------------------------------------
// Cache-busting query: Telegram clients cache Mini App pages hard.
const webAppUrl = `${url}/?v=${Date.now()}`
menuSet = true
try {
  await botApi('setChatMenuButton', {
    ...menuScope,
    menu_button: { type: 'web_app', text: env.DEV_TG_MENU_TEXT || 'Open dev', web_app: { url: webAppUrl } },
  })
}
catch (error) {
  menuSet = false
  fail(`setChatMenuButton failed: ${error.message}`)
}

console.log(`
[dev:tg] Ready. Open the dev bot and tap the menu button "${env.DEV_TG_MENU_TEXT || 'Open dev'}":
           ${testEnv ? `@${me.username} (test server: t.me links do not work, search the bot in the test account)` : `https://t.me/${me.username}`}
         Mini App URL: ${webAppUrl}
         Menu button scope: ${menuChatId ? `chat ${menuChatId} only` : 'all users of the dev bot'}
         Ctrl+C stops Vite and the tunnel and resets the menu button.
`)
