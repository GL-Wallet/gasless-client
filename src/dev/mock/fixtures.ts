/**
 * Realistic fixture data for mock mode (spec 017). Shapes follow the backend
 * (gasless-server docs/specs/009 §3) and TronGrid v1 / full-node answers.
 * Addresses are derived from the public BIP-39 test phrase, so they are valid TRON
 * addresses that hold nothing.
 */
import type { UserData } from '@/entities/user'
import type { Scenario } from './scenarios'
import { TronWeb } from 'tronweb'
import { MOCK_MNEMONIC } from './scenarios'

const derive = (index: number) => TronWeb.fromMnemonic(MOCK_MNEMONIC, `m/44'/195'/0'/0/${index}`).address

let cached: ReturnType<typeof build> | undefined
function build() {
  return {
    /** The seeded wallet (index 0). */
    wallet: derive(0),
    /** People the wallet paid or was paid by. */
    contacts: [derive(1), derive(2), derive(3)],
    /** Relay fee deposit address (/transfer/info, /fees/deposit-address). */
    deposit: derive(4),
    /** Exchange bank (/config/address). */
    bank: derive(5),
  }
}
export function addresses() {
  cached ??= build()
  return cached
}

export const MOCK_USER_ID = 'mock-user-1'
export const FEE = { min: 2.8, max: 5.6 }
export const ENERGY_TO_HOLDER = 64_285
export const ENERGY_TO_EMPTY = 130_285

export function randomTxid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** Incoming transfers added with "Simulate incoming 50 USDT" (this page load only). */
const incoming: Array<{ txid: string, at: number, amount: number }> = []

/**
 * Dev panel and e2e: a new incoming USDT transfer lands now. Raises the
 * balance, adds the history row and asks Home to poll (`gasless:refresh`).
 */
export function simulateIncoming(scenario: Scenario, amount = 50) {
  const txid = `ee${Date.now().toString(16).padStart(14, '0')}${Math.random().toString(16).slice(2).padEnd(48, '0')}`.slice(0, 64)
  incoming.unshift({ txid, at: Date.now(), amount })
  scenario.balances.USDT += amount
  window.dispatchEvent(new Event('gasless:refresh'))
  return txid
}

/** TronGrid `/v1/accounts/:a/transactions/trc20` items, newest first. */
export function usdtHistory(scenario: Scenario, owner: string) {
  const injected = incoming.map(r => ({
    transaction_id: r.txid,
    block_timestamp: r.at,
    from: addresses().contacts[1],
    to: owner,
    value: String(Math.round(r.amount * 1e6)),
    type: 'Transfer',
    token_info: { name: 'Tether USD', symbol: 'USDT', decimals: 6, address: 'TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs' },
  }))
  if (!scenario.history)
    return injected
  const { contacts } = addresses()
  const now = Date.now()
  const rows: Array<[number, 'in' | 'out', string, number]> = [
    [12 * MIN, 'out', contacts[0], 25],
    [3 * HOUR, 'in', contacts[1], 500],
    [1 * DAY, 'out', contacts[2], 74.25],
    [2 * DAY + 4 * HOUR, 'in', contacts[0], 1000],
    [5 * DAY, 'out', contacts[1], 150],
    [9 * DAY, 'in', contacts[2], 0.5],
  ]
  return [...injected, ...rows.map(([ago, dir, other, amount], i) => ({
    transaction_id: `${'ab'.repeat(30)}${String(i).padStart(4, '0')}`,
    block_timestamp: now - ago,
    from: dir === 'out' ? owner : other,
    to: dir === 'out' ? other : owner,
    value: String(Math.round(amount * 1e6)),
    type: 'Transfer',
    token_info: { name: 'Tether USD', symbol: 'USDT', decimals: 6, address: 'TG3XXyExBkPp9nzdajDZsozEu4BkaSJozs' },
  }))]
}

/** TronGrid `/v1/accounts/:a/transactions` (TRX) items, newest first. */
export function trxHistory(scenario: Scenario, owner: string) {
  if (!scenario.history)
    return []
  const { contacts, deposit } = addresses()
  const now = Date.now()
  const rows: Array<[number, string, string, number]> = [
    [12 * MIN, owner, deposit, 2.8],
    [4 * HOUR, contacts[1], owner, 50],
    [1 * DAY, owner, deposit, 5.6],
  ]
  return rows.map(([ago, from, to, amount], i) => ({
    txID: `${'cd'.repeat(30)}${String(i).padStart(4, '0')}`,
    block_timestamp: now - ago,
    raw_data: {
      contract: [{
        type: 'TransferContract',
        parameter: { value: { amount: Math.round(amount * 1e6), owner_address: TronWeb.address.toHex(from), to_address: TronWeb.address.toHex(to) } },
      }],
    },
  }))
}

export function referrals(): UserData[] {
  const names = ['alice_ton', 'bob_usdt', 'carol']
  return names.map((userName, i) => ({
    id: `mock-ref-${i + 1}`,
    userId: String(100000 + i),
    userName,
    currentReward: [1.2, 0.4, 0][i],
    totalReward: [6.2, 2.1, 0][i],
    isPartner: false,
    partnerRewardGrid: [],
    createdAt: new Date(Date.now() - (i + 2) * 7 * DAY).toISOString(),
  }))
}

/** Backend error envelope (spec 009 §3). */
export function errorEnvelope(statusCode: number, code: string, message: string, extra: Record<string, unknown> = {}) {
  return {
    statusCode,
    code,
    message,
    operationId: crypto.randomUUID(),
    error: statusCode === 409 ? 'Conflict' : statusCode === 503 ? 'Service Unavailable' : 'Bad Request',
    ...extra,
  }
}
