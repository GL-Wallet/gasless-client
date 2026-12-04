/**
 * The boot splash (index.html #gl-boot, painted before any JS) and its React
 * twin (SplashPage) read one CSS variable for the upload ring: --gl-p, 0..1.
 * Startup moves it forward with the real boot steps; `dismissBootSplash`
 * fades the pre-JS copy out (250 ms, the logo scales down) over the app.
 */

let progress = 0

/** Advances the ring (never backwards unless `reset`, which a Retry uses). */
export function setBootProgress(value: number, reset = false) {
  progress = reset ? value : Math.max(progress, value)
  document.documentElement.style.setProperty('--gl-p', String(Math.min(1, progress)))
}

/** Fades the pre-JS splash out and removes it. Safe to call more than once. */
export function dismissBootSplash() {
  const out = (window as { __glBootOut?: () => void }).__glBootOut
  if (out) {
    out()
    return
  }
  document.getElementById('gl-boot')?.remove()
}
