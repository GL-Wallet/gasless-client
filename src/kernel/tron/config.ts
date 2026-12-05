export const SERVER_PORT = 8000

export const TRON_MAINNET_WEB3PROVIDER = 'https://api.trongrid.io'
export const TRON_TESTNET_WEB3PROVIDER = 'https://api.shasta.trongrid.io'
export const TRON_NILE_WEB3PROVIDER = 'https://nile.trongrid.io'

export type TronNetwork = 'mainnet' | 'shasta' | 'nile' | 'local'

interface NetworkConfig {
  node: string
  usdt: string
  tronscan: string
  /** Base for the TronGrid v1 API (accounts, history). */
  v1: string
}

const NETWORKS: Record<Exclude<TronNetwork, 'local'>, NetworkConfig> = {
  mainnet: {
    node: TRON_MAINNET_WEB3PROVIDER,
    usdt: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    tronscan: 'https://tronscan.org',
    v1: `${TRON_MAINNET_WEB3PROVIDER}/v1`,
  },
  shasta: {
    node: TRON_TESTNET_WEB3PROVIDER,
    usdt: 'TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs',
    tronscan: 'https://shasta.tronscan.org',
    v1: `${TRON_TESTNET_WEB3PROVIDER}/v1`,
  },
  nile: {
    node: TRON_NILE_WEB3PROVIDER,
    usdt: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf',
    tronscan: 'https://nile.tronscan.org',
    v1: `${TRON_NILE_WEB3PROVIDER}/v1`,
  },
}

/** Loopback only: the local chain is a development node with no authentication. */
const LOCAL_NODE_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i

/**
 * Full-stack local development (docs/guides/dev-local.md): `VITE_TRON_NODE` points at a TRE node and
 * `VITE_USDT_CONTRACT_ADDRESS` at the MockUSDT deployed on it, `VITE_TRONGRID_BASE_URL` at the
 * local TronGrid v1 shim (TRE does not index TRC-20 transfers). Dev builds only, and the node must
 * be loopback — same rule as the dev API proxy — so a production bundle can never be pointed at a
 * local chain by a stray env file.
 */
function localChain(): NetworkConfig | null {
  if (!import.meta.env.DEV)
    return null
  const node = String(import.meta.env.VITE_TRON_NODE ?? '').trim().replace(/\/+$/, '')
  const usdt = String(import.meta.env.VITE_USDT_CONTRACT_ADDRESS ?? '').trim()
  if (!node || !usdt)
    return null
  if (!LOCAL_NODE_RE.test(node)) {
    console.warn(`[dev] VITE_TRON_NODE "${node}" is not a loopback address; ignoring the local chain.`)
    return null
  }
  const v1 = String(import.meta.env.VITE_TRONGRID_BASE_URL ?? '').trim().replace(/\/+$/, '')
  return { node, usdt, tronscan: node, v1: v1 || `${node}/v1` }
}

const local = localChain()

/**
 * Production builds are mainnet unless VITE_TRON_NETWORK is explicitly shasta or nile (the staging
 * build, see the backend's docs/runbooks/staging.md). Any other value in a production build is
 * mainnet. Dev builds use VITE_TRON_NETWORK, default shasta, and VITE_TRON_NODE for a local chain.
 * Must match the backend's network (openspec/specs/dev-experience/spec.md).
 */
function resolveNetwork(): Exclude<TronNetwork, 'local'> {
  const raw = String(import.meta.env.VITE_TRON_NETWORK ?? '').trim().toLowerCase()
  if (raw === 'shasta' || raw === 'nile')
    return raw
  if (import.meta.env.PROD)
    return 'mainnet'
  if (raw)
    console.warn(`[dev] VITE_TRON_NETWORK="${raw}" is not shasta|nile; using shasta.`)
  return 'shasta'
}

export const TRON_NETWORK: TronNetwork = local ? 'local' : resolveNetwork()
const current = local ?? NETWORKS[resolveNetwork()]

export const FULL_NODE: string = current.node
export const SOLIDITY_NODE: string = current.node
export const EVENT_SERVER: string = current.node
export const USDT_CONTRACT_ADDRESS: string = current.usdt
export const TRONGRID_V1_URL: string = current.v1
export const TRONSCAN_BASE_URL = current.tronscan
