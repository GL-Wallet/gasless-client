/** Welcome variants the owner is trying (`?welcome=1|2|3`, default 1; remembered for the session). */
export type WelcomeVariant = 1 | 2 | 3

export function welcomeVariant(): WelcomeVariant {
  if (typeof window === 'undefined')
    return 1
  const fromUrl = new URLSearchParams(window.location.search).get('welcome')
  if (fromUrl === '1' || fromUrl === '2' || fromUrl === '3') {
    sessionStorage.setItem('gl.welcome', fromUrl)
    return Number(fromUrl) as WelcomeVariant
  }
  const kept = sessionStorage.getItem('gl.welcome')
  return kept === '2' || kept === '3' ? Number(kept) as WelcomeVariant : 1
}

/**
 * Calls `go` once the pre-JS boot splash (#gl-boot, index.html) starts its
 * exit, or at once when it is already gone: the welcome's entrance plays as
 * the splash hands over, not hidden under it. Returns the cleanup.
 */
export function afterBootSplash(go: () => void): () => void {
  const boot = document.getElementById('gl-boot')
  if (!boot || boot.classList.contains('out')) {
    go()
    return () => {}
  }
  let cap: ReturnType<typeof setTimeout> | undefined
  const observer = new MutationObserver(() => {
    if (!boot.isConnected || boot.classList.contains('out'))
      done()
  })
  function done() {
    observer.disconnect()
    clearTimeout(cap)
    go()
  }
  observer.observe(boot, { attributes: true, attributeFilter: ['class'] })
  observer.observe(document.body, { childList: true })
  cap = setTimeout(done, 4000)
  return () => {
    observer.disconnect()
    clearTimeout(cap)
  }
}
