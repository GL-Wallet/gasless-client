#!/usr/bin/env node
/**
 * `npm run doctor` (spec 017): checks the local dev setup and says how to fix it.
 *
 *   npm run doctor            report only
 *   npm run doctor -- --fix   also delete stale deps caches (node_modules/.vite*) of ports
 *                             no server is listening on
 *
 * Never prints secrets: DEV_BOT_TOKEN is reported as set / missing / malformed only.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import net from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const fix = process.argv.includes('--fix')
let failures = 0
let warnings = 0
const ok = msg => console.log(`  [ok]   ${msg}`)
function warn(msg, hint) {
  warnings++
  console.log(`  [warn] ${msg}${hint ? `\n         -> ${hint}` : ''}`)
}
function bad(msg, hint) {
  failures++
  console.log(`  [FAIL] ${msg}${hint ? `\n         -> ${hint}` : ''}`)
}
const section = title => console.log(`\n${title}`)

function readEnvFile(file) {
  const values = {}
  if (!existsSync(file))
    return undefined
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)=(.*)$/.exec(line.trim())
    if (m)
      values[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return values
}

function portBusy(port) {
  // Busy if anything accepts a connection on localhost (IPv4 or IPv6).
  const probe = host => new Promise((resolve) => {
    const socket = net.connect({ port, host })
    socket.setTimeout(400)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('timeout', () => {
      socket.destroy()
      resolve(false)
    })
    socket.once('error', () => resolve(false))
  })
  return Promise.all([probe('127.0.0.1'), probe('::1')]).then(([a, b]) => a || b)
}

function whoListens(port) {
  const r = spawnSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpcn'], { encoding: 'utf8' })
  if (r.status !== 0 || !r.stdout)
    return ''
  const pid = /^p(\d+)/m.exec(r.stdout)?.[1]
  const cmd = /^c(.+)$/m.exec(r.stdout)?.[1]
  if (!pid)
    return ''
  const cwd = spawnSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], { encoding: 'utf8' }).stdout.match(/^n(.+)$/m)?.[1]
  return `${cmd ?? '?'} pid ${pid}${cwd ? ` in ${cwd.replace(homedir(), '~')}` : ''}`
}

function mainWorktree() {
  try {
    const m = /^gitdir: ?(\S.*)$/m.exec(readFileSync(path.join(root, '.git'), 'utf8'))
    return m ? path.resolve(root, m[1].trim(), '..', '..', '..') : undefined
  }
  catch {
    return undefined
  }
}

// --- Node and install ----------------------------------------------------------
section('Node and install')
const [major, minor] = process.versions.node.split('.').map(Number)
if (major > 20 || (major === 20 && minor >= 11))
  ok(`Node ${process.versions.node} (CI uses 20.x)`)
else
  bad(`Node ${process.versions.node}`, 'Use Node 20.11 or newer (nvm install 20)')
if (!existsSync(path.join(root, 'node_modules')))
  bad('node_modules missing', 'pnpm install (from the repo root)')
else if (!existsSync(path.join(root, 'node_modules', 'msw')))
  bad('dev dependencies missing (msw)', 'pnpm install (from the repo root)')
else {
  // This is a pnpm workspace: the lockfile lives at the repo root and pnpm marks an install with
  // node_modules/.modules.yaml, not npm's .package-lock.json. Stat-ing the npm paths unconditionally
  // threw ENOENT here and aborted every later section of the doctor (docs/product/audit-dx.md DX-1).
  const repoRoot = path.resolve(root, '../..')
  const lockfile = [
    path.join(repoRoot, 'pnpm-lock.yaml'),
    path.join(root, 'package-lock.json')
  ].find(p => existsSync(p))
  const installMarker = [
    path.join(repoRoot, 'node_modules', '.modules.yaml'),
    path.join(root, 'node_modules', '.modules.yaml'),
    path.join(root, 'node_modules', '.package-lock.json')
  ].find(p => existsSync(p))

  if (!lockfile)
    bad('no lockfile found', 'run pnpm install from the repo root')
  else if (!installMarker)
    bad('node_modules has no install marker', 'pnpm install (from the repo root)')
  else if (statSync(lockfile).mtimeMs > statSync(installMarker).mtimeMs + 1000)
    warn(`${path.basename(lockfile)} is newer than node_modules`, 'pnpm install (from the repo root)')
  else
    ok('node_modules installed')
}
const pwCache = process.env.PLAYWRIGHT_BROWSERS_PATH
  || (process.platform === 'darwin' ? path.join(homedir(), 'Library', 'Caches', 'ms-playwright') : path.join(homedir(), '.cache', 'ms-playwright'))
const pwBrowsers = existsSync(pwCache) ? readdirSync(pwCache) : []
for (const browser of ['chromium', 'firefox']) {
  if (pwBrowsers.some(d => d.startsWith(`${browser}-`)))
    ok(`Playwright ${browser} installed`)
  else
    warn(`Playwright ${browser} not installed (needed for test:e2e / ui:score)`, `npx playwright install ${browser}`)
}

// --- Certificates ------------------------------------------------------------------
section('HTTPS certificates')
const certDirs = [root, mainWorktree()].filter(Boolean).map(d => path.join(d, '.dev-certs'))
const certDir = certDirs.find(d => existsSync(path.join(d, 'cert.pem')) && existsSync(path.join(d, 'key.pem')))
const hasMkcert = spawnSync('mkcert', ['-help'], { stdio: 'ignore' }).status === 0
if (certDir) {
  const end = spawnSync('openssl', ['x509', '-enddate', '-noout', '-in', path.join(certDir, 'cert.pem')], { encoding: 'utf8' }).stdout.replace('notAfter=', '').trim()
  const expired = end && new Date(end) < new Date()
  if (expired)
    bad(`mkcert certificate expired (${end}) in ${certDir}`, `rm -rf ${certDir} && npm run dev:tg:local (recreates it)`)
  else
    ok(`trusted mkcert certificate in ${certDir.replace(homedir(), '~')}${end ? ` (valid until ${end})` : ''}: HTTPS modes use it, no warning`)
  if (spawnSync('certutil', ['-H'], { stdio: 'ignore' }).error)
    warn('Firefox may not trust the mkcert CA (nss certutil missing)', 'brew install nss && mkcert -install, then restart Firefox. Mock mode is plain http and needs no certificate.')
}
else {
  warn('no .dev-certs/: HTTPS modes use a self-signed certificate (browser warning)', hasMkcert
    ? 'mkcert -install && mkdir -p .dev-certs && mkcert -cert-file .dev-certs/cert.pem -key-file .dev-certs/key.pem 127.0.0.1 localhost ::1'
    : 'brew install mkcert nss && mkcert -install, then rerun doctor. Mock mode (npm run dev:mock) is plain http and needs none.')
}

// --- Env files ------------------------------------------------------------------------
section('Env files')
const dotenv = readEnvFile(path.join(root, '.env'))
const browserEnv = readEnvFile(path.join(root, '.env.browser.local'))
const mockLocal = readEnvFile(path.join(root, '.env.mock.local'))
if (existsSync(path.join(root, '.env.mock')))
  ok('.env.mock present (mock mode: no backend, no keys)')
else
  bad('.env.mock missing', 'git checkout .env.mock')
if (mockLocal?.VITE_API_BASE_URL)
  warn('.env.mock.local sets VITE_API_BASE_URL', 'Mock mode intercepts /api on any origin, but remove it to avoid surprises')
if (dotenv?.VITE_API_BASE_URL && /production|railway\.app/i.test(dotenv.VITE_API_BASE_URL))
  warn('.env points VITE_API_BASE_URL at production', 'Fine for `npm run dev` (classic); browser and mock modes override it')
if (!browserEnv) {
  warn('.env.browser.local missing (needed only for dev:browser / dev:tg)', 'cp .env.browser.example .env.browser.local')
}
else {
  const token = (browserEnv.DEV_BOT_TOKEN ?? '').trim()
  if (!token)
    warn('DEV_BOT_TOKEN is empty in .env.browser.local', 'Needed for dev:browser and dev:tg, not for dev:mock')
  else if (!/^\d{6,}:[\w-]{30,}$/.test(token))
    bad('DEV_BOT_TOKEN is set but does not look like a bot token (value not shown)')
  else
    ok('DEV_BOT_TOKEN is set (value not shown)')
  if (browserEnv.DEV_API_PROXY_TARGET && !/^https?:\/\/(?:localhost|127\.|10\.|192\.168\.)/.test(browserEnv.DEV_API_PROXY_TARGET))
    bad('DEV_API_PROXY_TARGET is not a local address', 'Point it at your local backend (http://localhost:3000)')
}

// --- Ports and caches ---------------------------------------------------------------------
section('Ports and dev caches')
const nm = path.join(root, 'node_modules')
const caches = existsSync(nm) ? readdirSync(nm).filter(d => /^\.vite(?:-\d+)?$/.test(d)) : []
const ports = new Set([5173, 5180, 5190, 5191, ...caches.map(d => Number(d.split('-')[1])).filter(Boolean)])
if (browserEnv?.DEV_PORT)
  ports.add(Number(browserEnv.DEV_PORT))
const busy = new Map()
for (const port of [...ports].sort((a, b) => a - b)) {
  if (await portBusy(port))
    busy.set(port, whoListens(port))
}
const roles = { 5173: 'dev / dev:browser default', 5180: 'dev:mock default', 5190: 'test:e2e', 5191: 'ui:score' }
for (const port of [...ports].sort((a, b) => a - b)) {
  const role = roles[port] ? ` (${roles[port]})` : ''
  if (busy.has(port))
    console.log(`  [info] port ${port}${role} in use${busy.get(port) ? `: ${busy.get(port)}` : ''}`)
  else
    console.log(`  [info] port ${port}${role} free`)
}
if (caches.includes('.vite'))
  console.log('  [info] node_modules/.vite is shared by servers started without DEV_PORT; run a second server with DEV_PORT=<port> (own cache)')
// Same reasoning as the install check: this workspace installs with pnpm, so the cache is stale
// against the root pnpm-lock.yaml. Stat-ing apps/miniapp/package-lock.json never matched anything.
const lockfile = [path.resolve(root, '../..', 'pnpm-lock.yaml'), path.join(root, 'package-lock.json')].find(p => existsSync(p))
const lockHash = lockfile ? statSync(lockfile).mtimeMs : 0
for (const dir of caches) {
  const port = Number(dir.split('-')[1]) || 5173
  const meta = path.join(nm, dir, 'deps', '_metadata.json')
  const stale = existsSync(meta) && statSync(meta).mtimeMs < lockHash
  const idle = !busy.has(port)
  const age = Math.round((Date.now() - statSync(path.join(nm, dir)).mtimeMs) / 86_400_000)
  if (fix && idle) {
    // Caches are disposable: --fix clears every cache no server is using (fixes a corrupted one too).
    rmSync(path.join(nm, dir), { recursive: true, force: true })
    ok(`removed ${dir} (no server on port ${port})`)
  }
  else if (stale || (idle && age > 14)) {
    warn(`${dir} is stale (${stale ? 'older than the lockfile' : `${age} days old`})`, idle ? 'pnpm --filter @gl-wallet/miniapp run doctor -- --fix' : `stop the server on ${port} first`)
  }
}
if (!caches.length)
  ok('no deps caches yet')

// --- White screen ---------------------------------------------------------------------------
section('If the page is white')
console.log(`  [info] Ad and tracker blockers (uBlock Origin, AdGuard, Firefox strict tracking protection) block
         dev files whose URL contains "analytics" or "posthog". Allow localhost in the blocker (Firefox:
         shield icon in the address bar). The dev overlay names the file that failed.
  [info] Two servers in one worktree: give each its own DEV_PORT (own deps cache).`)

console.log(`\n${failures ? `${failures} problem(s)` : 'No problems'}${warnings ? `, ${warnings} warning(s)` : ''}.`)
process.exit(failures ? 1 : 0)
