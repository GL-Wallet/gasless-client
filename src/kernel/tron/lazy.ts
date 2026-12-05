/**
 * The TronWeb kernel, loaded on demand.
 *
 * `tronweb` is ~860 KB of JavaScript (223 KB gzipped) and drags its whole
 * crypto stack with it (ethers, ethereum-cryptography, validator,
 * google-protobuf, bignumber, semver). Nothing on the unlock screen needs any
 * of it: the passcode is checked against a stored hash, and the first chain
 * read happens on Home, after unlock. So the kernel lives behind this module
 * and a cold start only pays for the few hundred bytes below.
 *
 * `loadTron()` is the only way in — memoized, rejecting without poisoning later
 * calls. `tronNow()` exposes the module once it is resident, which keeps the
 * few synchronous APIs the app already has (`getPrivateKey`, `deriveAddress`,
 * `getPrivateKeyFromPasscode`) synchronous: they read the kernel when it is
 * there and ask for a load when it is not.
 *
 * Rollup emits the kernel as its own `tron-*.js` chunk (vite.config.ts) and
 * `index.html` does not preload it.
 */
export type TronKernel = typeof import('./index')
export type TronWebModule = typeof import('tronweb')

let resident: TronKernel | null = null
let tronweb: TronWebModule | null = null
let pending: Promise<TronKernel> | null = null
let prefetchQueued = false

/** Loads (once) and resolves the Tron kernel. */
export function loadTron(): Promise<TronKernel> {
  if (resident)
    return Promise.resolve(resident)
  if (!pending) {
    // The kernel and the library it wraps are fetched together: the kernel's few
    // synchronous helpers (`restoreWallet`, `createRandom`, `decryptAndGetWallet`)
    // read TronWeb through `tronWebNow()`, so both must be resident together.
    pending = Promise.all([import('./index'), import('tronweb')]).then(
      ([kernel, library]) => {
        tronweb = library
        resident = kernel
        return kernel
      },
      (error: unknown) => {
        // A blocked or failed chunk must not make every later call fail.
        pending = null
        throw error
      },
    )
  }
  return pending
}

/**
 * The TronWeb module, for the kernel's synchronous helpers.
 *
 * Throws when it is not resident: every caller either lives behind
 * `loadTron()`/`tronNow()` (and the UI awaits `getPrivateKeyAsync`,
 * `deriveAddress`, `plan*`) or runs after unlock, when the idle prefetch has
 * already brought it in. A static `import 'tronweb'` in these modules is what
 * put 223 KB gzipped of wallet kernel back into the startup graph.
 */
export function tronWebNow(): TronWebModule {
  if (!tronweb)
    throw new Error('TronWeb is not loaded yet')
  return tronweb
}

/** The TronWeb module if it is resident, else null. Never starts a load. */
export function tronWebNowSafe(): TronWebModule | null {
  return tronweb
}

/** The kernel if it is already resident, else null. Never starts a load. */
export function tronNow(): TronKernel | null {
  return resident
}

export function isTronLoaded(): boolean {
  return resident !== null
}

/**
 * Warms the kernel while the app is idle, so the first balance read after
 * unlock does not wait for the download and parse. Safe to call often.
 */
export function prefetchTron(): void {
  if (prefetchQueued || resident)
    return
  prefetchQueued = true
  const start = () => {
    // A failed warm-up is not an error: the real call loads (and reports) again.
    void loadTron().catch(() => {})
  }
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (idle)
    idle(start, { timeout: 2500 })
  else
    window.setTimeout(start, 1200)
}
