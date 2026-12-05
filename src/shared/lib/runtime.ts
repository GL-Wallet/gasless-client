/**
 * Where the app runs. Decided once in main.tsx, before the first render.
 * - telegram: inside a Telegram client (the SDK started).
 * - web: a normal browser, a wallet's DApp browser, or the TronLink
 *   extension. No Telegram user, no CloudStorage, external wallets only.
 * See openspec/specs/own-wallet/spec.md.
 */
export type RuntimeMode = 'telegram' | 'web'

let mode: RuntimeMode = 'web'

export function setRuntimeMode(next: RuntimeMode) {
  mode = next
}

export function getRuntimeMode(): RuntimeMode {
  return mode
}

export function isTelegramRuntime(): boolean {
  return mode === 'telegram'
}
