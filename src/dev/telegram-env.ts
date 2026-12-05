import { emitEvent, mockTelegramEnv } from '@tma.js/sdk-react'
/**
 * Dev-only Telegram environment for running the Mini App in a normal browser.
 *
 * Imported first in `src/app/main.tsx`. Does nothing in production builds
 * (`import.meta.env.DEV` is false, so the whole body is dead code) and does
 * nothing inside a real Telegram client (launch params are present).
 *
 * What it provides outside Telegram:
 *  - launch params with initData. If the Vite dev server was started with
 *    DEV_BOT_TOKEN, the initData is validly signed for that bot (see
 *    `vite/dev-init-data.ts`), so a local backend using the same token accepts it.
 *  - answers to the Mini App methods this app uses, through `mockTelegramEnv`'s
 *    `onEvent` hook (@tma.js/sdk 3.x): CloudStorage (backed by localStorage),
 *    biometry (unavailable), QR scanner (window.prompt), theme, viewport and
 *    safe areas, home screen (unsupported), SecureStorage (unsupported, as on
 *    Telegram Desktop), and a fake bottom bar that renders MainButton and
 *    SecondaryButton so the native-button flows can be clicked in the browser.
 *
 * See docs/guides/dev-local.md.
 */
import { TELEGRAM_IOS_PALETTE } from '@/shared/lib/appearance'

declare global {
  interface Window {
    __GASLESS_DEV_INIT_DATA__?: string
    /** Set when this mock is active, so dev tools can tell mock from real Telegram. */
    __GASLESS_TMA_MOCKED__?: boolean
    /** Mock only: press Telegram's BackButton. */
    __GASLESS_PRESS_BACK__?: () => void
    TelegramWebviewProxy?: { postEvent: (eventType: string, eventData?: string) => void }
  }
}

const MOCK_MARKER = 'gasless-tma-mocked'
const MOCK_VERSION = '9.1'
const FORCE_WEB_KEY = 'gasless-force-web'

// --- Dev preview options (spec 017) ------------------------------------------
// Read from the URL (?scenario=funded&theme=dark&platform=ios&lang=ru&vp=390x844&panel=0)
// and kept in sessionStorage, because in-app navigation drops the query string.

export type DevTheme = 'light' | 'dark'
export type DevPlatform = 'ios' | 'android' | 'tdesktop'
export interface DevOptions {
  /** Mock-API scenario (mock mode only). */
  scenario: string
  theme?: DevTheme
  platform?: DevPlatform
  lang?: 'en' | 'ru' | 'uk'
  /** `WIDTHxHEIGHT` phone frame, or undefined for the full window. */
  viewport?: string
  /** False hides the dev panel (screenshots). */
  panel: boolean
  /** `fixed`: constant mock latency (stable screenshots and CLS). `slow`: 20 s, to capture loading and "Updating" states. */
  latency?: 'fixed' | 'slow'
  /** Mock: money POSTs answer this backend error code (src/dev/mock/errors.ts). */
  fail?: string
  /** Mock: GET /transfer/status answers this state (SUCCESS, FAILED, NOT_SENT final; PENDING open). */
  relay?: string
  /** Mock: every on-chain status lookup answers this (`failed`, or `pending` forever). */
  txstatus?: 'failed' | 'pending'
  /** `?reward=3.2`: the referral reward to claim (TRX); below the 5 TRX minimum shows the invite hero. */
  reward?: number
}

type OptionKey = 'scenario' | 'theme' | 'platform' | 'lang' | 'vp' | 'panel' | 'latency' | 'fail' | 'relay' | 'txstatus' | 'reward'
const OPTION_PREFIX = 'gasless-dev:'
export const DEFAULT_SCENARIO = 'funded'
/** Must match SCENARIOS in src/dev/mock/scenarios.ts (a typo must not get its own storage). */
const SCENARIO_IDS = ['new-user', 'funded', 'empty', 'errors-network', 'outcome-unknown', 'low-trx', 'low-fuel'] as const

function option(key: OptionKey, allowed?: readonly string[]): string | undefined {
  const fromUrl = new URLSearchParams(window.location.search).get(key)
  if (fromUrl !== null) {
    // `?theme=` (empty) clears a saved value.
    if (fromUrl === '')
      sessionStorage.removeItem(OPTION_PREFIX + key)
    else
      sessionStorage.setItem(OPTION_PREFIX + key, fromUrl)
  }
  const value = sessionStorage.getItem(OPTION_PREFIX + key) ?? undefined
  return value && (!allowed || allowed.includes(value)) ? value : undefined
}

export function readDevOptions(): DevOptions {
  const vp = option('vp')
  const asked = new URLSearchParams(window.location.search).get('scenario')
  if (asked && !(SCENARIO_IDS as readonly string[]).includes(asked))
    console.warn(`[mock] Unknown scenario "${asked}", using "${DEFAULT_SCENARIO}". Known: ${SCENARIO_IDS.join(', ')}`)
  return {
    scenario: option('scenario', SCENARIO_IDS) ?? DEFAULT_SCENARIO,
    theme: option('theme', ['light', 'dark']) as DevTheme | undefined,
    platform: option('platform', ['ios', 'android', 'tdesktop']) as DevPlatform | undefined,
    lang: option('lang', ['en', 'ru', 'uk']) as DevOptions['lang'],
    viewport: vp && /^\d{3,4}x\d{3,4}$/.test(vp) ? vp : undefined,
    panel: option('panel') !== '0',
    latency: option('latency', ['fixed', 'slow']) as 'fixed' | 'slow' | undefined,
    fail: option('fail'),
    relay: option('relay', ['SUCCESS', 'FAILED', 'NOT_SENT', 'PENDING']),
    txstatus: option('txstatus', ['failed', 'pending']) as DevOptions['txstatus'],
    reward: option('reward') !== undefined && Number.isFinite(Number(option('reward'))) ? Number(option('reward')) : undefined,
  }
}

const devOptions: DevOptions = import.meta.env.DEV
  ? readDevOptions()
  : { scenario: DEFAULT_SCENARIO, panel: false }

/**
 * CloudStorage lives in localStorage under this prefix. Mock mode keeps one store
 * per scenario, so scenarios never overwrite each other or the browser-mode wallet.
 */
export const STORAGE_PREFIX = import.meta.env.MODE === 'mock'
  ? `tma-mock-cloud:mock:${devOptions.scenario}:`
  : 'tma-mock-cloud:'

/** Phone-sized frame: a transformed <body> becomes the containing block of fixed elements. */
function applyViewportFrame(viewport: string | undefined) {
  if (!viewport)
    return
  const [width, height] = viewport.split('x').map(Number)
  const style = document.createElement('style')
  style.id = 'gasless-dev-viewport'
  style.textContent = `html{background:#7a7a80;height:100%}body{width:${width}px!important;height:${height}px!important;min-height:0!important;margin:16px auto!important;position:relative;transform:translateZ(0);overflow:auto;box-shadow:0 0 0 1px #0006,0 12px 40px #0008;border-radius:12px}`
  document.head.appendChild(style)
}

function frameSize(): { width: number, height: number } {
  const [width, height] = devOptions.viewport?.split('x').map(Number) ?? [window.innerWidth, window.innerHeight]
  return { width, height }
}

/**
 * Real Telegram clients either inject TelegramWebviewProxy (mobile, desktop),
 * embed the app in an iframe (Web A/K), or pass launch params in the URL hash.
 * Do not use retrieveLaunchParams() here: it also reads sessionStorage, which
 * this mock fills, so a reload would look like "inside Telegram".
 */
function isInsideTelegram(): boolean {
  if (window.TelegramWebviewProxy)
    return true
  if (window.location.hash.includes('tgWebAppData'))
    return true
  // Telegram Web A/K embed the app in an iframe and pass launch params in the
  // hash on load; the SDK then keeps them in sessionStorage ("tapps/launchParams").
  // MOCK_MARKER: launch params in this tab were written by this mock, not by Telegram.
  return inIframe()
    && !sessionStorage.getItem(MOCK_MARKER)
    && Object.keys(sessionStorage).some(k => k.toLowerCase().includes('launchparams'))
}

function mockPlatform(): 'ios' | 'android' | 'tdesktop' {
  if (devOptions.platform)
    return devOptions.platform
  const ua = navigator.userAgent
  if (/android/i.test(ua))
    return 'android'
  if (/iphone|ipad|ipod/i.test(ua))
    return 'ios'
  return 'tdesktop'
}

/** Answers asynchronously, like a Telegram client. */
function emit(eventType: string, eventData?: unknown) {
  setTimeout(() => (emitEvent as (t: string, d?: unknown) => void)(eventType, eventData), 0)
}

function storageKeys(): string[] {
  return Object.keys(localStorage)
    .filter(k => k.startsWith(STORAGE_PREFIX))
    .map(k => k.slice(STORAGE_PREFIX.length))
}

function invokeCustomMethod(method: string, params: any): unknown {
  switch (method) {
    case 'getStorageValues':
      return Object.fromEntries((params.keys as string[]).map(k => [k, localStorage.getItem(STORAGE_PREFIX + k) ?? '']))
    case 'saveStorageValue':
      // Telegram rejects non-string values; storing "undefined" would hide app bugs.
      if (typeof params.value !== 'string')
        throw new Error(`saveStorageValue: value for "${params.key}" must be a string, got ${typeof params.value}`)
      localStorage.setItem(STORAGE_PREFIX + params.key, params.value)
      return true
    case 'getStorageKeys':
      return storageKeys()
    case 'deleteStorageValues':
      (params.keys as string[]).forEach(k => localStorage.removeItem(STORAGE_PREFIX + k))
      return true
    default:
      throw new Error(`[tma-mock] custom method not mocked: ${method}`)
  }
}

// --- Fake bottom bar (MainButton / SecondaryButton) ------------------------

interface BottomButtonState {
  is_visible?: boolean
  is_active?: boolean
  is_progress_visible?: boolean
  text?: string
  color?: string
  text_color?: string
  position?: 'left' | 'right' | 'top' | 'bottom'
}

// Like Telegram iOS: a 50 pt button, 16 pt from the sides and the bottom edge.
const ROW_HEIGHT = 74
let BAR_HEIGHT = ROW_HEIGHT
const bar = { main: {} as BottomButtonState, secondary: {} as BottomButtonState }

function renderBottomBar() {
  let el = document.getElementById('tma-mock-bottom-bar')
  if (!el) {
    el = document.createElement('div')
    el.id = 'tma-mock-bottom-bar'
    el.setAttribute('data-tma-mock', '')
    Object.assign(el.style, {
      position: 'fixed',
      left: '0',
      right: '0',
      bottom: '0',
      height: `${BAR_HEIGHT}px`,
      display: 'flex',
      gap: '8px',
      padding: '8px 16px 16px',
      boxSizing: 'border-box',
      background: 'var(--tg-bottom-bar-color, #111)',
      zIndex: '2147483647',
      // Modal dialogs set pointer-events: none on <body>; the real bar is outside the page.
      pointerEvents: 'auto',
    })
    // Taps on the real bar never reach the page, so they must not count as
    // "outside clicks" that close an open drawer or dialog.
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'focusin'])
      el.addEventListener(type, e => e.stopPropagation())
    // On <html>, not <body>: a transform on body (sheet scale-back) would make body the
    // containing block, and the bar would ride below the screen when the page is taller.
    document.documentElement.appendChild(el)
  }
  el.replaceChildren()

  // Like Telegram: the SecondaryButton's position decides the order and whether they stack.
  const pos = bar.secondary.position ?? 'left'
  const stacked = !!(bar.main.is_visible && bar.secondary.is_visible) && (pos === 'top' || pos === 'bottom')
  BAR_HEIGHT = stacked ? ROW_HEIGHT * 2 - 16 : ROW_HEIGHT
  el.style.height = `${BAR_HEIGHT}px`
  el.style.flexDirection = stacked ? 'column' : 'row'
  const buttons: Array<[BottomButtonState, string]> = pos === 'left' || pos === 'top'
    ? [[bar.secondary, 'secondary_button_pressed'], [bar.main, 'main_button_pressed']]
    : [[bar.main, 'main_button_pressed'], [bar.secondary, 'secondary_button_pressed']]
  for (const [state, event] of buttons) {
    if (!state.is_visible)
      continue
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = state.text ?? ''
    // The loader sits at the right end and the label stays centred.
    if (state.is_progress_visible) {
      const spinner = document.createElement('span')
      spinner.setAttribute('aria-hidden', 'true')
      spinner.setAttribute('data-tma-mock-loader', '')
      Object.assign(spinner.style, {
        position: 'absolute',
        right: '16px',
        top: '15px',
        width: '20px',
        height: '20px',
        borderRadius: '50%',
        border: '2px solid currentColor',
        borderRightColor: 'transparent',
        boxSizing: 'border-box',
        animation: 'tma-mock-spin 0.8s linear infinite',
      })
      button.appendChild(spinner)
      if (!document.getElementById('tma-mock-spin')) {
        const style = document.createElement('style')
        style.id = 'tma-mock-spin'
        style.textContent = '@keyframes tma-mock-spin { to { transform: rotate(360deg) } }'
        document.head.appendChild(style)
      }
    }
    button.setAttribute('data-tma-mock-button', event === 'main_button_pressed' ? 'main' : 'secondary')
    // Tests and screen readers can tell an inactive native button from an active one.
    button.setAttribute('data-active', String(state.is_active !== false && !state.is_progress_visible))
    button.setAttribute('aria-disabled', String(state.is_active === false))
    Object.assign(button.style, {
      flex: '1',
      position: 'relative',
      height: '50px',
      border: '0',
      borderRadius: '12px',
      font: '600 17px/1 system-ui, sans-serif',
      // Like Telegram: an inactive button keeps the colour the app set (else grey with hint text),
      // and the SecondaryButton defaults to a tinted, not a filled, button.
      ...(state.is_active === false && !state.color
        ? { background: 'color-mix(in srgb, var(--tg-theme-hint-color, #8e8e93) 22%, var(--tg-theme-bg-color, #1c1c1e))', color: 'var(--tg-theme-hint-color, #8e8e93)' }
        : event === 'secondary_button_pressed' && !state.color
          ? { background: 'color-mix(in srgb, var(--tg-theme-button-color, #2ea6ff) 14%, transparent)', color: 'var(--tg-theme-button-color, #2ea6ff)' }
          : { background: state.color ?? '#2ea6ff', color: state.text_color ?? '#fff' }),
      cursor: 'pointer',
    })
    // Telegram still reports presses on an inactive button; the app must ignore them.
    button.addEventListener('click', () => emit(event))
    el.appendChild(button)
  }

  const visible = !!(bar.main.is_visible || bar.secondary.is_visible)
  el.style.display = visible ? 'flex' : 'none'
  // Like Telegram, the bottom bar takes height from the webview, not the page.
  const root = document.getElementById('root')
  if (root)
    root.style.height = visible ? `calc(100% - ${BAR_HEIGHT}px)` : ''
  // Portaled bottom sheets (vaul drawers) are fixed to the window bottom; lift them too.
  let lift = document.getElementById('tma-mock-bottom-bar-lift')
  if (!lift) {
    lift = document.createElement('style')
    lift.id = 'tma-mock-bottom-bar-lift'
    document.head.appendChild(lift)
  }
  lift.textContent = visible ? `[vaul-drawer]{bottom:${BAR_HEIGHT}px !important}` : ''
}

// --- Method handling --------------------------------------------------------

function viewportPayload() {
  return {
    height: frameSize().height - (bar.main.is_visible || bar.secondary.is_visible ? BAR_HEIGHT : 0),
    width: frameSize().width,
    is_expanded: true,
    is_state_stable: true,
  }
}

function handleMethod(name: string, params: any, themeParams: Record<string, string>) {
  // Test hook: the chrome colour calls (header / background / bottom bar), in order.
  if (name.endsWith('_color'))
    ((window as any).__tmaColorEvents ??= []).push(`${name.replace('web_app_set_', '')} ${JSON.stringify(params)}`)
  switch (name) {
    case 'web_app_invoke_custom_method': {
      const answer = () => {
        try {
          emit('custom_method_invoked', { req_id: params.req_id, result: invokeCustomMethod(params.method, params.params) })
        }
        catch (error) {
          emit('custom_method_invoked', { req_id: params.req_id, error: String(error) })
        }
      }
      // QA knob: localStorage 'tma-mock:storage-delay:<key>' = ms delays a read
      // of that CloudStorage key (a slow client on a cold start).
      const keys: string[] = params.method === 'getStorageValues' ? (params.params?.keys ?? []) : []
      const delay = Math.max(0, ...keys.map(k => Number(localStorage.getItem(`tma-mock:storage-delay:${k}`)) || 0))
      if (delay)
        setTimeout(answer, delay)
      else
        answer()
      return
    }
    case 'web_app_request_theme':
      emit('theme_changed', { theme_params: themeParams })
      return
    case 'web_app_request_viewport':
      emit('viewport_changed', viewportPayload())
      return
    case 'web_app_request_safe_area':
      emit('safe_area_changed', { top: 0, bottom: 0, left: 0, right: 0 })
      return
    case 'web_app_request_content_safe_area':
      emit('content_safe_area_changed', { top: 0, bottom: 0, left: 0, right: 0 })
      return
    case 'web_app_request_fullscreen':
      emit('fullscreen_failed', { error: 'UNSUPPORTED' })
      return
    // Biometry is reported unavailable; requests that would otherwise wait
    // for an answer are answered as failed.
    case 'web_app_biometry_get_info':
    case 'web_app_biometry_request_access':
      // QA knob: localStorage 'tma-mock:biometry' = '1' acts as a biometric device:
      // Face ID on iOS, a fingerprint reader on Android (as real devices report).
      if (localStorage.getItem('tma-mock:biometry') === '1') {
        const granted = name === 'web_app_biometry_request_access' || localStorage.getItem('tma-mock:biometry-granted') === '1'
        if (granted)
          localStorage.setItem('tma-mock:biometry-granted', '1')
        emit('biometry_info_received', { available: true, type: mockPlatform() === 'android' ? 'finger' : 'face', access_requested: granted, access_granted: granted, token_saved: !!localStorage.getItem('tma-mock:biometry-token'), device_id: 'dev' })
        return
      }
      emit('biometry_info_received', { available: false })
      return
    case 'web_app_biometry_request_auth': {
      // Count of prompts shown (tests: a double mount must not prompt twice).
      ;(window as any).__tmaBiometryPrompts = ((window as any).__tmaBiometryPrompts ?? 0) + 1
      const token = localStorage.getItem('tma-mock:biometry-token')
      // QA knobs: 'tma-mock:biometry-auth' = 'cancel' answers failed (the user
      // cancelled); 'tma-mock:biometry-delay' = ms before the answer (Face ID
      // takes a moment). A device with biometry on and no token answers
      // authorized with an empty token, as the real clients do.
      const outcome = localStorage.getItem('tma-mock:biometry-auth') === 'cancel'
        ? { status: 'failed' }
        : token
          ? { status: 'authorized', token }
          : localStorage.getItem('tma-mock:biometry') === '1' ? { status: 'authorized', token: '' } : { status: 'failed' }
      const delay = Number(localStorage.getItem('tma-mock:biometry-delay')) || 0
      if (delay)
        setTimeout(() => emit('biometry_auth_requested', outcome), delay)
      else
        emit('biometry_auth_requested', outcome)
      return
    }
    case 'web_app_biometry_update_token':
      if (localStorage.getItem('tma-mock:biometry') === '1') {
        const token = (params as { token?: string } | undefined)?.token
        if (token)
          localStorage.setItem('tma-mock:biometry-token', token)
        else
          localStorage.removeItem('tma-mock:biometry-token')
        emit('biometry_token_updated', { status: token ? 'updated' : 'removed' })
        return
      }
      emit('biometry_token_updated', { status: 'failed' })
      return
    case 'web_app_open_scan_qr_popup': {
      // eslint-disable-next-line no-alert
      const text = window.prompt(params?.text || 'QR scanner (dev mock): paste the QR text')
      if (text)
        emit('qr_text_received', { data: text })
      else
        emit('scan_qr_popup_closed', {})
      return
    }
    case 'web_app_close_scan_qr_popup':
      emit('scan_qr_popup_closed', {})
      return
    case 'web_app_request_write_access':
      // eslint-disable-next-line no-alert
      emit('write_access_requested', { status: window.confirm('Allow the bot to message you? (dev mock)') ? 'allowed' : 'cancelled' })
      return
    case 'web_app_check_home_screen':
      // QA knob: localStorage 'tma-mock:home-screen' = 'missed' | 'added'.
      emit('home_screen_checked', { status: localStorage.getItem('tma-mock:home-screen') ?? 'unsupported' })
      return
    case 'web_app_add_to_home_screen':
      localStorage.setItem('tma-mock:home-screen', 'added')
      emit('home_screen_added')
      return
    // Telegram Desktop behaviour: the version says 9.x, the storage says no.
    case 'web_app_secure_storage_get_key':
    case 'web_app_secure_storage_save_key':
    case 'web_app_secure_storage_restore_key':
    case 'web_app_secure_storage_clear':
      emit('secure_storage_failed', { req_id: params?.req_id, error: 'UNSUPPORTED' })
      return
    // Telegram's BackButton: its visibility on <html data-tg-back> for e2e
    // (U13); press it with window.__GASLESS_PRESS_BACK__() or the dev panel.
    case 'web_app_setup_back_button':
      document.documentElement.dataset.tgBack = (params as { is_visible?: boolean } | undefined)?.is_visible ? '1' : '0'
      return
    case 'web_app_setup_main_button':
      bar.main = params ?? {}
      renderBottomBar()
      emit('viewport_changed', viewportPayload())
      return
    case 'web_app_setup_secondary_button':
      bar.secondary = params ?? {}
      renderBottomBar()
      emit('viewport_changed', viewportPayload())
      return
    // Social payments (spec 003): answer like a client that sends.
    case 'web_app_send_prepared_message':
      emit('prepared_message_sent', {})
      return
    default:
      // eslint-disable-next-line no-console
      console.debug('[tma-mock] method', name, params)
  }
}

function unsignedInitData(): string {
  const user = { id: 99999999, first_name: 'Dev', username: 'gasless_dev', language_code: devOptions.lang ?? 'en' }
  return new URLSearchParams({
    user: JSON.stringify(user),
    auth_date: String(Math.floor(Date.now() / 1000)),
    // The SDK 3.x schema requires `signature` (Bot API 8.0+); its value is not checked client-side.
    signature: 'dev-unsigned',
    hash: 'unsigned-dev-init-data',
  }).toString()
}

function inIframe(): boolean {
  try {
    return window.self !== window.top
  }
  catch {
    return true
  }
}

/**
 * `?web=1` (kept for the tab in sessionStorage): no Telegram mock, so the app
 * runs as the plain web app (spec 007), the same as production outside
 * Telegram. `?web=0` switches back.
 */
function forceWeb(): boolean {
  const param = new URLSearchParams(window.location.search).get('web')
  if (param === '1')
    sessionStorage.setItem(FORCE_WEB_KEY, '1')
  else if (param === '0')
    sessionStorage.removeItem(FORCE_WEB_KEY)
  return sessionStorage.getItem(FORCE_WEB_KEY) === '1'
}

if (import.meta.env.DEV && forceWeb()) {
  // eslint-disable-next-line no-console
  console.info('[tma-mock] ?web=1: running as the plain web app (no Telegram mock).')
}
else if (import.meta.env.DEV && !isInsideTelegram() && inIframe()) {
  // Inside an iframe the SDK talks to window.parent; the dev setup supports
  // top-level tabs only (see docs/guides/dev-local.md).
  console.warn('[tma-mock] Running in an iframe outside Telegram is not supported. Open the dev URL in a top-level browser tab.')
}
else if (import.meta.env.DEV && !isInsideTelegram()) {
  const signed = window.__GASLESS_DEV_INIT_DATA__
  // Mock mode needs no signature: the mock API accepts any initData.
  if (!signed && import.meta.env.MODE !== 'mock') {
    console.warn('[tma-mock] DEV_BOT_TOKEN is not set for the Vite dev server: initData is unsigned and the backend will answer 403. See docs/guides/dev-local.md.')
  }

  window.__GASLESS_TMA_MOCKED__ = true
  // Telegram's BackButton press (the header Back, Android's system Back).
  window.__GASLESS_PRESS_BACK__ = () => emit('back_button_pressed')
  sessionStorage.setItem(MOCK_MARKER, '1')

  const dark = devOptions.theme
    ? devOptions.theme === 'dark'
    : window.matchMedia?.('(prefers-color-scheme: dark)').matches
  applyViewportFrame(devOptions.viewport)
  // Telegram iOS theme params (shared with the Appearance setting, shared/lib/appearance.ts).
  const themeParams: Record<string, string> = { ...TELEGRAM_IOS_PALETTE[dark ? 'dark' : 'light'] }

  mockTelegramEnv({
    launchParams: {
      tgWebAppThemeParams: themeParams,
      tgWebAppData: signed ?? unsignedInitData(),
      tgWebAppVersion: MOCK_VERSION,
      tgWebAppPlatform: mockPlatform(),
    },
    // Outside an iframe this defines window.TelegramWebviewProxy, so every
    // Mini App method the app posts lands here.
    onEvent: ({ name, params }) => handleMethod(name, params, themeParams),
  })

  // eslint-disable-next-line no-console
  console.info('[tma-mock] Running outside Telegram with a mocked environment. CloudStorage keys use localStorage prefix', STORAGE_PREFIX)
}

export {}
