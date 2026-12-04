/**
 * The boot splash: index.html paints it (#gl-boot) before any JS, over the
 * app. SplashPage renders the same markup under it (`BOOT_SPLASH_HTML`, read
 * once when the bundle starts, so there is one source), and
 * `dismissBootSplash` crossfades the pre-JS copy into the app (200 ms).
 */

/** Inner markup of the pre-JS splash (our own static index.html). */
export const BOOT_SPLASH_HTML = typeof document === 'undefined'
  ? ''
  : document.getElementById('gl-boot')?.innerHTML ?? ''

/** Fades the pre-JS splash out and removes it. Safe to call more than once. */
export function dismissBootSplash() {
  const out = (window as { __glBootOut?: () => void }).__glBootOut
  if (out) {
    out()
    return
  }
  document.getElementById('gl-boot')?.remove()
}
