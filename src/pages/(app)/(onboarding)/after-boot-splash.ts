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
