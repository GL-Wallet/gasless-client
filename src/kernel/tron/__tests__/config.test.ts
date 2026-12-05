import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The local-chain branch (`pnpm dev:local`, docs/guides/dev-local.md). The module reads import.meta.env at
 * import time, so every case loads a fresh copy after stubbing.
 *
 * Vitest loads the app's own `.env.local`, and runs with `DEV=false, PROD=true` (mode `test`), so
 * every case has to stub both `DEV` and the VITE_* values it relies on — a real dev session's
 * `.env.local` would otherwise leak in and make the "no local node" case resolve to `local`.
 */
async function load() {
  vi.resetModules()
  return import('../config')
}

const USDT = 'TMockUsdt1111111111111111111111111111'

/** Clears the values a dev session's `.env.local` may provide. */
function resetChainEnv() {
  // `resolveNetwork()` returns mainnet whenever PROD is set, so the dev fallback (shasta) needs
  // both flags stubbed, not just DEV.
  vi.stubEnv('DEV', true)
  vi.stubEnv('PROD', false)
  vi.stubEnv('VITE_TRON_NODE', '')
  vi.stubEnv('VITE_USDT_CONTRACT_ADDRESS', '')
  vi.stubEnv('VITE_TRONGRID_BASE_URL', '')
  vi.stubEnv('VITE_TRON_NETWORK', '')
}

beforeEach(resetChainEnv)
afterEach(() => vi.unstubAllEnvs())

describe('tron config — local chain', () => {
  it('a loopback VITE_TRON_NODE + USDT moves the whole chain to the local node', async () => {
    vi.stubEnv('VITE_TRON_NODE', 'http://127.0.0.1:9091')
    vi.stubEnv('VITE_USDT_CONTRACT_ADDRESS', USDT)
    vi.stubEnv('VITE_TRONGRID_BASE_URL', 'http://127.0.0.1:9400/v1')

    const config = await load()
    expect(config.TRON_NETWORK).toBe('local')
    expect(config.FULL_NODE).toBe('http://127.0.0.1:9091')
    expect(config.SOLIDITY_NODE).toBe('http://127.0.0.1:9091')
    expect(config.EVENT_SERVER).toBe('http://127.0.0.1:9091')
    expect(config.USDT_CONTRACT_ADDRESS).toBe(USDT)
    expect(config.TRONGRID_V1_URL).toBe('http://127.0.0.1:9400/v1')
  })

  it('defaults the TronGrid base to <node>/v1 (TRE answers it) when no shim URL is set', async () => {
    vi.stubEnv('VITE_TRON_NODE', 'http://localhost:9091')
    vi.stubEnv('VITE_USDT_CONTRACT_ADDRESS', USDT)

    const config = await load()
    expect(config.TRONGRID_V1_URL).toBe('http://localhost:9091/v1')
  })

  it('ignores a non-loopback node: a dev bundle never points at a remote chain by accident', async () => {
    vi.stubEnv('VITE_TRON_NODE', 'https://api.trongrid.io')
    vi.stubEnv('VITE_USDT_CONTRACT_ADDRESS', USDT)

    const config = await load()
    expect(config.TRON_NETWORK).toBe('shasta')
    expect(config.FULL_NODE).toBe('https://api.shasta.trongrid.io')
  })

  it('stays on shasta in dev when no local node is configured (unchanged default)', async () => {
    const config = await load()
    expect(config.TRON_NETWORK).toBe('shasta')
    expect(config.USDT_CONTRACT_ADDRESS).toBe('TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs')
    expect(config.TRONGRID_V1_URL).toBe('https://api.shasta.trongrid.io/v1')
  })
})
