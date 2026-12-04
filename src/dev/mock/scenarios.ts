/**
 * Mock-API scenarios (spec 017). Pick one with `?scenario=<id>` or the dev panel.
 * Each scenario keeps its own CloudStorage (see STORAGE_PREFIX in telegram-env.ts).
 */
/** Keep in sync with SCENARIO_IDS in src/dev/telegram-env.ts. */
export type ScenarioId = 'new-user' | 'funded' | 'empty' | 'errors-network' | 'outcome-unknown' | 'low-trx' | 'low-fuel'

export interface Scenario {
  id: ScenarioId
  label: string
  /** Seed a wallet and PIN so the app opens at the PIN screen, then Home. */
  hasWallet: boolean
  /** Backend already knows this Telegram user. */
  userExists: boolean
  balances: { USDT: number, TRX: number }
  /** Account exists on chain (has ever received TRX). */
  activated: boolean
  history: boolean
  /** Every /api call fails like a lost connection. */
  apiDown: boolean
  /** TronGrid is unreachable too (balances fall back to 0, history errors). */
  chainDown: boolean
  /** POST /transfer and /exchange answer 409 OUTCOME_UNKNOWN; tx status stays pending. */
  outcomeUnknown: boolean
  /** Rewards: 3 invited friends and 8.3 TRX to claim (the active Rewards layout); off = a new referrer. */
  referrals: boolean
}

const base: Omit<Scenario, 'id' | 'label'> = {
  hasWallet: true,
  userExists: true,
  balances: { USDT: 1250.75, TRX: 42.5 },
  activated: true,
  history: true,
  apiDown: false,
  chainDown: false,
  outcomeUnknown: false,
  referrals: true,
}

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  'new-user': { ...base, id: 'new-user', label: 'New user (onboarding)', hasWallet: false, userExists: false, balances: { USDT: 0, TRX: 0 }, activated: false, history: false, referrals: false },
  'funded': { ...base, id: 'funded', label: 'Funded wallet' },
  'empty': { ...base, id: 'empty', label: 'Empty wallet', balances: { USDT: 0, TRX: 0 }, activated: false, history: false, referrals: false },
  'errors-network': { ...base, id: 'errors-network', label: 'Network errors', apiDown: true, chainDown: true },
  'outcome-unknown': { ...base, id: 'outcome-unknown', label: 'Send: outcome unknown', outcomeUnknown: true },
  'low-trx': { ...base, id: 'low-trx', label: 'Low TRX', balances: { USDT: 300, TRX: 0.4 } },
  // TRX for 2 transfers (2.8 + 0.345 each): Home's fee fuel card in its low state.
  'low-fuel': { ...base, id: 'low-fuel', label: 'Low fee fuel', balances: { USDT: 300, TRX: 8 }, referrals: false },
}

export function getScenario(id: string): Scenario {
  if (id in SCENARIOS)
    return SCENARIOS[id as ScenarioId]
  console.warn(`[mock] Unknown scenario "${id}", using "funded". Known: ${Object.keys(SCENARIOS).join(', ')}`)
  return SCENARIOS.funded
}

/** PIN of every seeded wallet. Shown in the dev panel. */
export const MOCK_PIN = '111111'
/**
 * BIP-39 test-vector phrase: public, never holds funds. Seeded wallets derive their
 * address from it. Not a secret, and mock mode never reaches a real network.
 */
export const MOCK_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'
