# `features/buy` — fiat on-ramp ("Buy USDT")

Buy USDT with a card through the server-side provider (Guardarian). This slice
is **data only**: it never opens a window, never renders, and produces **reason
codes, not copy**. The UI owns `openExternalLink` and every user-facing string.

## Backend contract

```
GET  /api/buy/config
     -> { available: boolean, provider: 'guardarian' | null, fiats: string[],
          minFiat?: number | null, maxFiat?: number | null }

POST /api/buy/session   { address: string, fiat: string, amount: number }
     -> { url: string }        400 on bad input, 503 when no provider is configured
```

`axiosInstance` already prefixes `api`, so the paths above are written as
`/buy/config` and `/buy/session`. The provider key lives on the server; the
`url` it returns carries it, so **the URL is never logged** anywhere in this
layer.

When the server reports `available: true` it **always** sends `minFiat` and
`maxFiat` (`apps/api/src/buy/buy.service.ts` `getConfig`). A missing pair or a
pair with `min > max` is therefore a broken answer, not "no limits": it is
treated as unusable (see below) and reported via `unusableReason`.

## States: four honest answers, never "no answer = unsupported"

| `useBuyConfig()` | meaning | what the screen shows |
| --- | --- | --- |
| `available` | provider configured, usable limits | the in-app buy form (fiat + amount → checkout) |
| `loading` | first fetch in flight | spinner |
| `unavailable` | provider genuinely off: `200 available:false`, older backend (404), 401/403, 503/501 | fall back to `LINKS.buy` (`fallbackBuyUrl()`) |
| `offline` | the answer never arrived: no response, timeout, `isNetworkFailure`, 408/429 | retry — **not** "your region is unsupported" |
| `error` | unexpected 5xx | retry |

Every settled state carries `retry: () => void` (it is `() => void refetch()`
in the hook), so the screen has one action for all three of them. `isTerminalConfig(state)`
is the type guard for "not loading any more".

A lost connection is retried once automatically inside the query
(`retry: retryReads(1)` from `shared/lib/net/retry.ts`, which retries a
no-response/timeout/5xx read and honours `Retry-After` on 408/429), so a blip
usually settles on `available` before anything is shown. `staleTime` stays 5
minutes.

An `available: true` answer that had to be downgraded is not swallowed:
`useBuyConfig` calls `console.warn('[buy] unusable buy config', unusableReason(data))`
once per answer (`unusableReason(config)` is the pure part:
`'no-provider' | 'no-fiats' | 'inverted-limits' | null`).

`fallbackBuyUrl()` is the **single owner of the `LINKS.buy` (`VITE_BUY_URL`)
precedence inside this slice**: no other module in `features/buy` reads that
link, and `LINKS.buy` itself is untouched. It returns `undefined` when the
build sets no link, so the caller keeps its own "not available" body.

## Payability: one rule

`canPay(amount, config)` is the only payability rule, and `startPurchase` uses
it too:

- finite and `> 0`;
- at most `FIAT_DECIMALS` (`2`) decimals — a fiat charge has whole cents, so
  `50.123` is refused instead of rounded (`Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-9`);
- inside `minFiat`/`maxFiat`, both **inclusive**.

`isPayableAmount(amount, min, max)` is the same rule without a config object.
There is no `clampAmount`: the screen refuses an amount, it never silently
rewrites one.

## API surface (`features/buy`)

```
// model/api.ts
interface BuyConfig { available: boolean, provider: 'guardarian' | null, fiats: string[], minFiat?: number | null, maxFiat?: number | null }
interface BuySessionRequest { address: string, fiat: string, amount: number }
interface BuySessionResult { url: string }
const buyApi: { getConfig(): Promise<BuyConfig>, createSession(data: BuySessionRequest): Promise<BuySessionResult> }

// model/config.ts
interface BuyAvailable { state: 'available', provider: string, fiats: string[], minFiat: number, maxFiat: number }
type BuyConfigState =
  | { state: 'loading' }
  | BuyAvailable
  | { state: 'unavailable', retry: () => void }
  | { state: 'offline', retry: () => void }
  | { state: 'error', retry: () => void }
isTerminalConfig(state): boolean
classifyConfigError(error): 'unavailable' | 'offline' | 'error'
unusableReason(config: BuyConfig): 'no-provider' | 'no-fiats' | 'inverted-limits' | null
toAvailable(config): BuyAvailable | undefined      // undefined also for missing / inverted limits
canPay(amount: number, config: BuyAvailable): boolean

// model/queries.ts
useBuyConfig(): BuyConfigState                     // queryKey ['buy','config'], staleTime 5 min, retry: retryReads(1)
fallbackBuyUrl(): string | undefined               // LINKS.buy, the single owner

// model/purchase.ts
type BuyStartReason = 'invalid-amount' | 'unsupported-fiat' | 'unavailable' | 'rejected' | 'busy' | 'failed'
type BuyStartResult = { ok: true, url: string } | { ok: false, reason: BuyStartReason }
startPurchase(fiat, amount, { config, address, createSession }): Promise<BuyStartResult>
classifySessionError(error): BuyStartReason
isStartingPurchase(address): boolean                // module-scoped single-flight, keyed by address

// model/helpers.ts
defaultFiat(config): string                         // UAH → first configured → USD
isPayableAmount(amount, min?, max?): boolean
FIAT_DECIMALS                                       // 2

// model/useBuyUsdt.ts
useBuyUsdt({ address }): { config, startPurchase(fiat, amount), isStarting, reset() }
```

### Reason codes

| reason | when |
| --- | --- |
| `invalid-amount` | non-finite / ≤ 0 / more than 2 decimals / outside the limits, or a 400/422 carrying `code: 'AMOUNT_TOO_LOW'` or `'AMOUNT_ABOVE_LIMIT'` (stale bounds — refetch the config and offer the new limits) |
| `unsupported-fiat` | the fiat is not in `config.fiats` |
| `unavailable` | the config is not `available`, or the server answered 503/501 (no provider configured) |
| `rejected` | the provider refused the request: 400/422 without an actionable `code` |
| `busy` | another `startPurchase` for the same address is still running |
| `failed` | anything else: no answer, timeout, unexpected 5xx, a 2xx with no `url`, no address |

`startPurchase` never rejects and never opens anything.

### Single-flight

A module-scoped `Set` keyed by the trimmed address (same approach as
`features/social/model/usePayRequest.ts`) makes two concurrent starts for one
address impossible: the second call returns `{ ok: false, reason: 'busy' }`
without touching `createSession`. The key is cleared in `finally`, and it
survives the unmount/remount a navigation or the provider redirect forces.
`isStartingPurchase(address)` exposes it for tests and for UI that wants to
know.

### Using it from the UI

```
const { config, startPurchase, isStarting, reset } = useBuyUsdt({ address })

const onBuy = async () => {
  reset()                                    // a new attempt clears the last failure
  const result = await startPurchase(fiat, amount)
  if (result.ok) {
    // The ONLY place the checkout URL is opened.
    openExternalLink(result.url)
    return
  }
  // 'invalid-amount' from the server means the bounds moved: re-read the config
  // (config.state === 'available' → config.retry() or a fresh mount) instead of
  // telling the user their amount was wrong.
  toast.error(copyForReason(result.reason))
}

// config.state === 'unavailable' → open fallbackBuyUrl() instead of the form
//                                 (undefined → the "not available" body).
// config.state === 'offline' | 'error' → offer config.retry().
// The disabled CTA reads canPay(amount, config) once config.state === 'available'.
```

`startPurchase` validates locally before any request: a non-finite, zero or
negative amount, an amount with more than two decimals, an amount outside
`minFiat`/`maxFiat` and a fiat outside `fiats` are refused without touching the
network, and `unavailable` is returned while the config is anything but
`available`.

## Rules this slice keeps

- No new dependencies; no `any` in exported types.
- It never calls `openExternalLink` / `window.open` — the returned `url` is the caller's.
- It never logs the checkout URL (it contains the provider `api_key`). The only
  thing logged is the *reason* a config was unusable.
- No user-facing strings: only reason codes.
- One state machine per concern: the hook exposes the config and one action;
  the attempt's own UI state stays in the page.

## Tests

`apps/miniapp/src/features/buy/__tests__/buy-usdt.test.ts` — `defaultFiat`
preference order, `isPayableAmount` / `canPay` (inclusive bounds, the
two-decimal rule), the config mapping (`toAvailable` incl. missing / inverted
limits, `unusableReason`, `classifyConfigError` incl. the offline bucket,
`isTerminalConfig`), `classifySessionError` (503/501 vs 400/422 vs the
`AMOUNT_*` codes), and `startPurchase` for every refusal, the happy path, and
single-flight (two concurrent calls ⇒ one `createSession`), with `../model/api`
mocked (`vi.mock`).

```bash
pnpm --filter @gl-wallet/miniapp exec vitest run src/features/buy
```
