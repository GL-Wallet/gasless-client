import {
  backButton,
  closingBehavior,
  init,
  isTMA,
  mainButton,
  miniApp,
  postEvent,
  secondaryButton,
  settingsButton,
  swipeBehavior,
  themeParams,
  viewport,
} from '@tma.js/sdk-react'
import { detectSecureStorage } from './capabilities'
import { ensureSdkCanParse, getPlatform } from './launch'
import { safe, safeAsync } from './safe'

/**
 * Fullscreen (Bot API 8.0) on phones only. Telegram's header then floats over
 * the app, and MainLayout pads the content with the safe-area CSS vars.
 * Desktop and web keep the normal window.
 */
const FULLSCREEN_ON_MOBILE = true
const MOBILE_PLATFORMS = ['ios', 'android', 'android_x']

let initialized = false

/**
 * Initializes the Telegram SDK once, before React renders.
 * Replaces the 1.x `<SDKProvider>` plus the setup postEvents in MiniAppConfig.
 * Returns false outside Telegram (no launch params, no webview proxy).
 */
export function initTelegram(): boolean {
  if (initialized)
    return true
  if (!ensureSdkCanParse() || !isTMA())
    return false

  // init() posts `iframe_ready` and listens for reload/custom-style events.
  if (safe('init', () => init()) === undefined)
    return false
  initialized = true

  safe('backButton.mount', () => backButton.mount())
  safe('settingsButton.mount', () => settingsButton.mount())
  safe('settingsButton.show', () => settingsButton.show())
  safe('mainButton.mount', () => mainButton.mount())
  safe('mainButton.hide', () => mainButton.hide())
  safe('secondaryButton.mount', () => secondaryButton.mount())
  // mount() restores the last state from sessionStorage after a reload without
  // posting it; reset to a known state so the client and the SDK agree.
  safe('secondaryButton.hide', () => secondaryButton.hide())
  safe('closingBehavior.mount', () => closingBehavior.mount())
  safe('closingBehavior.disableConfirmation', () => closingBehavior.disableConfirmation())
  safe('swipeBehavior.mount', () => swipeBehavior.mount())
  safe('swipeBehavior.disableVertical', () => swipeBehavior.disableVertical())

  // themeParams -> --tg-theme-* CSS vars (bg-color, text-color, button-color, ...).
  safe('themeParams.mount', () => themeParams.mount())
  safe('themeParams.bindCssVars', () => themeParams.bindCssVars())
  // miniApp -> --tg-bg-color, --tg-header-color, --tg-bottom-bar-color.
  safe('miniApp.mount', () => miniApp.mount())
  safe('miniApp.bindCssVars', () => miniApp.bindCssVars())

  safe('viewport.expand', () => viewport.expand())
  void mountViewport()

  safe('miniApp.ready', () => miniApp.ready())

  if (import.meta.env.DEV) {
    // Capability report for SecureStorage (spec 004 design note). Detection only.
    // eslint-disable-next-line no-console
    void detectSecureStorage().then(s => console.info('[telegram] SecureStorage:', s, '| platform', getPlatform()))
  }
  return true
}

async function mountViewport() {
  // Viewport mount asks the client for viewport and safe areas; never hang the app on it.
  const mounted = await safeAsync('viewport.mount', async () => {
    await viewport.mount({ timeout: 3000 })
    return true
  })
  if (!mounted)
    return
  // --tg-viewport-height, --tg-viewport-stable-height,
  // --tg-viewport-safe-area-inset-*, --tg-viewport-content-safe-area-inset-*
  safe('viewport.bindCssVars', () => viewport.bindCssVars())
  refreshViewportOnResize()

  if (
    FULLSCREEN_ON_MOBILE
    && MOBILE_PLATFORMS.includes(getPlatform())
    && viewport.requestFullscreen.isSupported()
    && !viewport.isFullscreen()
  ) {
    await safeAsync('viewport.requestFullscreen', () => viewport.requestFullscreen({ timeout: 3000 }))
  }
}

let resizeBound = false

/**
 * Keypad screens are sized by --tg-viewport-stable-height. Some clients (desktop
 * windows, the dev mock) resize the webview without a viewport_changed event,
 * leaving the stable height stale and an empty band under the docked keypad.
 * On every window resize, ask the client for the viewport again (answered with
 * viewport_changed, which tma.js binds to the CSS vars). Debounced; harmless
 * when the client already sent it.
 */
export function refreshViewportOnResize(target: Pick<Window, 'addEventListener'> = window, post: (method: 'web_app_request_viewport') => void = m => postEvent(m)): void {
  if (resizeBound)
    return
  resizeBound = true
  let timer: ReturnType<typeof setTimeout> | undefined
  target.addEventListener('resize', () => {
    clearTimeout(timer)
    timer = setTimeout(() => safe('web_app_request_viewport', () => post('web_app_request_viewport')), 120)
  })
}

/** Test hook. */
export function resetViewportRefreshForTests(): void {
  resizeBound = false
}
