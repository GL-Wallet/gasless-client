#!/usr/bin/env node
/**
 * `pnpm run preview:branches` (spec 017): one URL to preview every UI branch in mock mode.
 *
 *   pnpm run preview:branches                          worktrees named ui-* or feat-* next to this one
 *   pnpm run preview:branches -- ../ui-send ui/social  worktree paths, folder names or branch names
 *   pnpm run preview:branches -- --port=5300           hub port (branches get the next ports)
 *   pnpm run preview:branches -- --install             run `pnpm install --frozen-lockfile` in worktrees without node_modules
 *
 * Starts `vite --mode mock` in each worktree on its own port (so its own deps cache,
 * node_modules/.vite-<port>), serves an index at http://localhost:<hub port> with each branch,
 * its last commit and up/down status, and stops everything on Ctrl+C.
 * A worktree without mock mode (src/dev/mock, which lives on main) is listed but
 * not started. Nothing is written to the worktrees (except `pnpm install` with --install).
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('..', import.meta.url))
const flags = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map((a) => {
  const [k, v] = a.slice(2).split('=')
  return [k, v ?? '1']
}))
const positional = process.argv.slice(2).filter(a => !a.startsWith('--'))
const HUB_PORT = Number(flags.port) || 5300
const MAX_BRANCHES = 20
const log = msg => console.log(`[preview] ${msg}`)

const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' }).stdout?.trim() ?? ''

function listWorktrees() {
  const out = git(here, 'worktree', 'list', '--porcelain')
  return out.split('\n\n').map((block) => {
    const wt = block.match(/^worktree (.+)$/m)?.[1]
    const branch = block.match(/^branch refs\/heads\/(.+)$/m)?.[1] ?? '(detached)'
    return wt ? { path: wt, branch } : undefined
  }).filter(Boolean)
}

function pickWorktrees() {
  const all = listWorktrees()
  if (!positional.length) {
    return all.filter(w => path.basename(path.dirname(w.path)).endsWith('-wt') && /^(?:ui|feat)-/.test(path.basename(w.path)))
  }
  return positional.map((arg) => {
    const byPath = all.find(w => w.path === path.resolve(arg))
    const byName = all.find(w => path.basename(w.path) === arg || w.branch === arg)
    const found = byPath ?? byName
    if (!found)
      log(`No worktree matches "${arg}" (see git worktree list). Skipped.`)
    return found
  }).filter(Boolean)
}

function portFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen({ port, host: 'localhost' }, () => server.close(() => resolve(true)))
  })
}

async function up(port) {
  try {
    const res = await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1500) })
    return res.ok
  }
  catch {
    return false
  }
}

const worktrees = pickWorktrees().slice(0, MAX_BRANCHES)
if (!worktrees.length) {
  log('No worktrees to preview. Pass paths or branch names, e.g. pnpm run preview:branches -- ui/send')
  process.exit(1)
}

const children = []
const entries = []
let nextPort = HUB_PORT + 1
/** Spawns one mock server per worktree. Called once the hub port is bound. */
async function startServers() {
  for (const wt of worktrees) {
    const entry = {
      ...wt,
      name: path.basename(wt.path),
      commit: git(wt.path, 'log', '-1', '--format=%h %s (%cr)'),
      port: undefined,
      state: 'starting',
      note: '',
      logs: [],
    }
    entries.push(entry)
    if (!existsSync(path.join(wt.path, 'src', 'dev', 'mock', 'index.ts'))) {
      entry.state = 'no-mock'
      entry.note = 'No mock mode in this branch yet: it needs src/dev/mock, which lives on main.'
      continue
    }
    if (!existsSync(path.join(wt.path, 'node_modules', '.bin', 'vite'))) {
      if (!flags.install) {
        entry.state = 'no-deps'
        entry.note = `node_modules missing: run pnpm install in ${wt.path} (or pass --install)`
        continue
      }
      log(`pnpm install in ${entry.name} ...`)
      if (spawnSync('pnpm', ['install', '--frozen-lockfile'], { cwd: wt.path, stdio: 'inherit' }).status !== 0) {
        entry.state = 'no-deps'
        entry.note = 'pnpm install failed'
        continue
      }
    }
    while (!(await portFree(nextPort))) nextPort++
    entry.port = nextPort++
    const child = spawn(path.join(wt.path, 'node_modules', '.bin', 'vite'), ['--mode', 'mock'], {
      cwd: wt.path,
      env: { ...process.env, DEV_PORT: String(entry.port), FORCE_COLOR: '0' },
      detached: true, // own process group: Ctrl+C stops vite and its workers
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const keep = (chunk) => {
      for (const line of String(chunk).split('\n').filter(Boolean)) {
        entry.logs.push(line)
        if (entry.logs.length > 80)
          entry.logs.shift()
      }
    }
    child.stdout.on('data', keep)
    child.stderr.on('data', keep)
    child.on('exit', (code) => {
      entry.state = 'down'
      entry.note = `vite exited (${code}). Last lines: ${entry.logs.slice(-3).join(' | ')}`
    })
    children.push(child)
    log(`${entry.branch} -> http://localhost:${entry.port}/`)
  }
}

async function refresh() {
  await Promise.all(entries.filter(e => e.port).map(async (e) => {
    const isUp = await up(e.port)
    if (isUp)
      e.state = 'up'
    else if (e.state === 'up')
      e.state = 'down'
  }))
}
setInterval(refresh, 3000).unref()

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
// Same ids as src/dev/mock/scenarios.ts (the hub runs outside Vite, so it cannot import them).
const SCENARIOS = ['funded', 'new-user', 'empty', 'low-trx', 'errors-network', 'outcome-unknown']

function page() {
  const rows = entries.map((e, i) => {
    const base = e.port ? `http://localhost:${e.port}` : ''
    const links = e.port
      ? `${SCENARIOS.map(s => `<a href="${base}/?scenario=${s}" target="_blank">${s}</a>`).join(' · ')
      } · <a href="${base}/?scenario=funded&vp=390x844" target="_blank">phone frame</a> · <a href="/logs/${i}" target="_blank">logs</a>`
      : esc(e.note)
    const title = e.port ? `<a href="${base}/" target="_blank"><b>${esc(e.branch)}</b></a>` : `<b>${esc(e.branch)}</b>`
    return `<tr><td>${title}<br><small>${esc(e.name)}${e.port ? ` · :${e.port}` : ''}</small></td>
      <td><span class="s" data-i="${i}">${esc(e.state)}</span></td>
      <td><small>${esc(e.commit)}</small></td><td>${links}</td></tr>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Gasless branch previews</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;color:#111;background:#f5f5f7}table{border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;width:100%}
td,th{padding:10px 12px;border-bottom:1px solid #eee;text-align:left;vertical-align:top}a{color:#0a7cff}
.s{white-space:nowrap;font-weight:600;padding:2px 8px;border-radius:999px;background:#eee}.s.up{background:#d6f5dd;color:#0a6b1f}.s.down,.s.no-deps{background:#fde2e1;color:#a30d06}.s.starting{background:#fff3cd}
@media (prefers-color-scheme:dark){body{background:#000;color:#eee}table{background:#1c1c1e}td,th{border-color:#333}.s{background:#333}}</style>
<h1>Branch previews (mock mode)</h1>
<p>Each branch runs <code>vite --mode mock</code>: no backend, no Telegram. PIN <code>111111</code>. The orange DEV pill switches scenario, theme, platform, language and viewport. Ctrl+C in the terminal stops all.</p>
<table><tr><th>Branch</th><th>Status</th><th>Last commit</th><th>Open</th></tr>${rows}</table>
<p><small>White page? Allow localhost in ad/tracker blockers (uBlock, AdGuard, Firefox strict protection). Then <code>pnpm run doctor</code>.</small></p>
<script>setInterval(async()=>{const s=await fetch('/status.json').then(r=>r.json()).catch(()=>null);if(!s)return;document.querySelectorAll('.s').forEach(el=>{const e=s[el.dataset.i];el.textContent=e.state;el.className='s '+e.state})},3000)</script>`
}

const hub = http.createServer((req, res) => {
  // DNS rebinding: only answer pages opened as localhost.
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '')) {
    res.statusCode = 403
    res.end('Host not allowed')
    return
  }
  if (req.url === '/status.json') {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(entries.map(e => ({ state: e.state, port: e.port }))))
    return
  }
  const logMatch = /^\/logs\/(\d+)$/.exec(req.url ?? '')
  if (logMatch && entries[Number(logMatch[1])]) {
    res.setHeader('content-type', 'text/plain; charset=utf-8')
    res.end(entries[Number(logMatch[1])].logs.join('\n'))
    return
  }
  res.setHeader('content-type', 'text/html; charset=utf-8')
  res.end(page())
})
// Servers left over from a hub that was killed hard (kill -9, closed terminal): stop them first.
const PIDFILE = path.join(tmpdir(), `gasless-preview-${HUB_PORT}.json`)
function killGroups(pids, signal) {
  for (const pid of pids) {
    try {
      process.kill(-pid, signal)
    }
    catch {}
  }
}
if (existsSync(PIDFILE)) {
  try {
    const old = JSON.parse(readFileSync(PIDFILE, 'utf8'))
    if (Array.isArray(old) && old.length) {
      log(`Stopping ${old.length} server(s) left by a previous hub on this port ...`)
      killGroups(old, 'SIGTERM')
      await new Promise(resolve => setTimeout(resolve, 1500))
      killGroups(old, 'SIGKILL')
    }
  }
  catch {}
  rmSync(PIDFILE, { force: true })
}

// Bind the hub port first: a busy port should fail before any server or npm ci starts.
await new Promise((resolve) => {
  hub.once('error', (error) => {
    log(`Hub port ${HUB_PORT}: ${error.message}. Try --port=<another>.`)
    process.exit(1)
  })
  hub.listen(HUB_PORT, 'localhost', resolve)
})
log(`Open http://localhost:${HUB_PORT}/  (use "localhost", not 127.0.0.1; Ctrl+C stops everything)`)
await startServers()
writeFileSync(PIDFILE, JSON.stringify(children.map(c => c.pid)))

let stopping = false
function shutdown(code = 0) {
  if (stopping)
    return
  stopping = true
  process.exitCode = code
  log('Stopping ...')
  hub.close()
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM')
    }
    catch {}
  }
  setTimeout(() => {
    for (const child of children) {
      try {
        process.kill(-child.pid, 'SIGKILL')
      }
      catch {}
    }
    process.exit(code)
  }, 1500).unref()
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
process.on('SIGHUP', () => shutdown(0))
process.on('uncaughtException', (error) => {
  console.error(error)
  shutdown(1)
})
// Last resort on any exit: no vite server outlives the hub.
process.on('exit', () => {
  killGroups(children.map(c => c.pid), 'SIGKILL')
  rmSync(PIDFILE, { force: true })
})
