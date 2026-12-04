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
 *  - a fake `TelegramWebviewProxy` that answers the Mini App methods this app
 *    uses: CloudStorage (backed by localStorage), biometry (unavailable), QR
 *    scanner (window.prompt), theme and viewport requests.
 *
 * See docs/dev-setup.md.
 */
import { mockTelegramEnv } from '@telegram-apps/sdk-react'

declare global {
  interface Window {
    __GASLESS_DEV_INIT_DATA__?: string
    /** Set when this mock is active, so dev tools can tell mock from real Telegram. */
    __GASLESS_TMA_MOCKED__?: boolean
    TelegramWebviewProxy?: { postEvent: (eventType: string, eventData?: string) => void }
  }
}

const STORAGE_PREFIX = 'tma-mock-cloud:'
const MOCK_MARKER = 'gasless-tma-mocked'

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
  // hash on load; the SDK then keeps them in sessionStorage.
  // MOCK_MARKER: launch params in this tab were written by this mock, not by Telegram.
  return inIframe()
    && !sessionStorage.getItem(MOCK_MARKER)
    && Object.keys(sessionStorage).some(k => k.includes('launch-params'))
}

function mockPlatform(): 'ios' | 'android' | 'tdesktop' {
  const ua = navigator.userAgent
  if (/android/i.test(ua))
    return 'android'
  if (/iphone|ipad|ipod/i.test(ua))
    return 'ios'
  return 'tdesktop'
}

/** Sends an event to the SDK the same way a Telegram client does. */
function emit(eventType: string, eventData: unknown) {
  setTimeout(() => {
    window.dispatchEvent(new MessageEvent('message', {
      data: JSON.stringify({ eventType, eventData }),
      source: window.parent,
    }))
  }, 0)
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

function handlePostEvent(eventType: string, rawData?: string) {
  const data = rawData ? JSON.parse(rawData) : undefined
  switch (eventType) {
    case 'web_app_invoke_custom_method': {
      try {
        emit('custom_method_invoked', { req_id: data.req_id, result: invokeCustomMethod(data.method, data.params) })
      }
      catch (error) {
        emit('custom_method_invoked', { req_id: data.req_id, error: String(error) })
      }
      return
    }
    // Biometry is reported unavailable; requests that would otherwise wait forever
    // (SDK has no timeout for them) are answered as failed.
    case 'web_app_biometry_get_info':
      emit('biometry_info_received', { available: false })
      return
    case 'web_app_biometry_request_access':
      emit('biometry_info_received', { available: false })
      return
    case 'web_app_biometry_request_auth':
      emit('biometry_auth_requested', { status: 'failed' })
      return
    case 'web_app_biometry_update_token':
      emit('biometry_token_updated', { status: 'failed' })
      return
    case 'web_app_open_scan_qr_popup': {
      // eslint-disable-next-line no-alert
      const text = window.prompt(data?.text || 'QR scanner (dev mock): paste the QR text')
      emit(text ? 'qr_text_received' : 'scan_qr_popup_closed', text ? { data: text } : {})
      return
    }
    case 'web_app_close_scan_qr_popup':
      emit('scan_qr_popup_closed', {})
      return
    default:
      // eslint-disable-next-line no-console
      console.debug('[tma-mock] postEvent', eventType, data)
  }
}

function unsignedInitData(): string {
  const user = { id: 99999999, first_name: 'Dev', username: 'gasless_dev', language_code: 'en' }
  return new URLSearchParams({
    user: JSON.stringify(user),
    auth_date: String(Math.floor(Date.now() / 1000)),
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

if (import.meta.env.DEV && !isInsideTelegram() && inIframe()) {
  // Inside an iframe the SDK talks to window.parent, not to TelegramWebviewProxy,
  // so this mock cannot answer it (and cross-origin parents cannot be patched).
  console.warn('[tma-mock] Running in an iframe outside Telegram is not supported. Open the dev URL in a top-level browser tab.')
}
else if (import.meta.env.DEV && !isInsideTelegram()) {
  const signed = window.__GASLESS_DEV_INIT_DATA__
  if (!signed) {
    console.warn('[tma-mock] DEV_BOT_TOKEN is not set for the Vite dev server: initData is unsigned and the backend will answer 403. See docs/dev-setup.md.')
  }

  window.TelegramWebviewProxy = { postEvent: handlePostEvent }
  window.__GASLESS_TMA_MOCKED__ = true
  sessionStorage.setItem(MOCK_MARKER, '1')

  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  mockTelegramEnv({
    themeParams: dark
      ? { bgColor: '#000000', textColor: '#ffffff', hintColor: '#8e8e93', buttonColor: '#2ea6ff', buttonTextColor: '#ffffff', secondaryBgColor: '#1c1c1e', linkColor: '#2ea6ff' }
      : { bgColor: '#ffffff', textColor: '#000000', hintColor: '#8e8e93', buttonColor: '#2ea6ff', buttonTextColor: '#ffffff', secondaryBgColor: '#f2f2f7', linkColor: '#2ea6ff' },
    initDataRaw: signed ?? unsignedInitData(),
    version: '7.10',
    platform: mockPlatform(),
  })

  // eslint-disable-next-line no-console
  console.info('[tma-mock] Running outside Telegram with a mocked environment. CloudStorage keys use localStorage prefix', STORAGE_PREFIX)
}

export {}
