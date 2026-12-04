export const SERVER_PORT = 8000

export const TRON_MAINNET_WEB3PROVIDER = 'https://api.trongrid.io'
export const TRON_TESTNET_WEB3PROVIDER = 'https://api.shasta.trongrid.io'
export const TRON_NILE_WEB3PROVIDER = 'https://nile.trongrid.io'

export type TronNetwork = 'mainnet' | 'shasta' | 'nile'

const NETWORKS: Record<TronNetwork, { node: string, usdt: string, tronscan: string }> = {
  mainnet: { node: TRON_MAINNET_WEB3PROVIDER, usdt: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', tronscan: 'https://tronscan.org' },
  shasta: { node: TRON_TESTNET_WEB3PROVIDER, usdt: 'TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs', tronscan: 'https://shasta.tronscan.org' },
  nile: { node: TRON_NILE_WEB3PROVIDER, usdt: 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf', tronscan: 'https://nile.tronscan.org' },
}

/**
 * Production builds are mainnet unless VITE_TRON_NETWORK is explicitly shasta or nile (the staging
 * build, see the backend's docs/runbooks/staging.md). Any other value in a production build is
 * mainnet. Dev builds use VITE_TRON_NETWORK, default shasta as before. Must match the backend's
 * network (docs/specs/006-real-telegram-dev.md).
 */
function resolveNetwork(): TronNetwork {
  const raw = String(import.meta.env.VITE_TRON_NETWORK ?? '').trim().toLowerCase()
  if (raw === 'shasta' || raw === 'nile')
    return raw
  if (import.meta.env.PROD)
    return 'mainnet'
  if (raw)
    console.warn(`[dev] VITE_TRON_NETWORK="${raw}" is not shasta|nile; using shasta.`)
  return 'shasta'
}

export const TRON_NETWORK: TronNetwork = resolveNetwork()
const current = NETWORKS[TRON_NETWORK]

export const FULL_NODE: string = current.node
export const SOLIDITY_NODE: string = current.node
export const EVENT_SERVER: string = current.node
export const USDT_CONTRACT_ADDRESS: string = current.usdt
export const TRONGRID_V1_URL = `${current.node}/v1`
export const TRONSCAN_BASE_URL = current.tronscan
