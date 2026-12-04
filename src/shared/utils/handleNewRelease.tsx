/* eslint-disable ts/ban-ts-comment */
/* eslint-disable no-console */
const FILENAME = 'RELEASE'
/** Release id we already reloaded for in this tab: stops a reload loop when localStorage does not persist. */
const RELOADED_FOR_KEY = 'RELEASE_RELOADED_FOR'
const FETCH_TIMEOUT_MS = 4000

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key)
  }
  catch {
    return null
  }
}

function safeSet(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value)
    return storage.getItem(key) === value
  }
  catch {
    return false
  }
}

/**
 * Reloads the page once when a new deploy is detected (never on the first launch). Never blocks startup for long:
 * the request has a timeout, failures are ignored, and it reloads at most once per release per tab.
 */
export async function handleNewRelease() {
  if (typeof window === 'undefined')
    return

  const resourceURL = `/${FILENAME}?v=${Date.now().toString()}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(resourceURL, { cache: 'no-store', signal: controller.signal })
    if (!res.ok)
      return
    const releaseId = (await res.text()).trim()
    // Missing file falls back to index.html on the static server: not a release id.
    if (!releaseId || releaseId.length > 100 || releaseId.startsWith('<'))
      return

    const releaseIdFromStorage = safeGet(localStorage, FILENAME)
    if (releaseId === releaseIdFromStorage) {
      console.log('No new release detected.')
      return
    }

    const stored = safeSet(localStorage, FILENAME, releaseId)
    // First launch on this device: this page already is the latest release.
    // Reloading would only flash an "Updating" toast over the welcome.
    if (releaseIdFromStorage === null)
      return
    const alreadyReloaded = safeGet(sessionStorage, RELOADED_FOR_KEY) === releaseId
    if (!stored || alreadyReloaded)
      return
    safeSet(sessionStorage, RELOADED_FOR_KEY, releaseId)

    // Silent: this runs behind the splash, so a toast and a wait only add time.
    console.log('New release detected. Reloading page')

    window.location.reload(
      // @ts-expect-error
      true, // https://developer.mozilla.org/en-US/docs/Web/API/Location/reload#forceget
    )
  }
  catch {
    console.error('error', 'An error occurred while verifying release id')
  }
  finally {
    clearTimeout(timer)
  }
}
