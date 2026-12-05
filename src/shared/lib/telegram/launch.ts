/**
 * Launch parameters, read leniently.
 *
 * The SDK (`@tma.js/sdk` 3.x) validates launch params strictly: initData must
 * contain `signature` (Bot API 8.0+). An older Telegram client that omits it
 * would make `retrieveLaunchParams()` and `init()` throw, and the app would not
 * start. So the app reads the raw values itself, and the SDK gets a copy that
 * passes its schema (see `ensureSdkCanParse`). The raw initData sent to the
 * backend is never modified.
 */
import { retrieveLaunchParams } from '@tma.js/sdk-react'
import { storageSet } from '@/shared/lib/safe-storage'

const OWN_KEY = 'gasless/launchParams'
const SDK_KEY = 'tapps/launchParams'
const PATCHED_KEY = 'gasless/launchParamsPatched'

export interface TelegramUser {
  id: number
  username?: string
  firstName?: string
  lastName?: string
  /** Telegram profile photo (https URL), when the user's privacy settings allow it. */
  photoUrl?: string
  languageCode?: string
  /** The user already allowed the bot to message them (initData `allows_write_to_pm`). */
  allowsWriteToPm?: boolean
}

function fromUrl(url: string): string {
  return url.replace(/^[^?#]*[?#]/, '').replace(/[?#]/g, '&')
}

/**
 * The SDK's stored launch params (it writes them after a successful parse, e.g.
 * the dev mock or Telegram Web after an in-app reload), unless this module
 * patched them.
 */
function sdkStoredUnpatched(): string | null {
  if (sessionStorage.getItem(PATCHED_KEY))
    return null
  const raw = sessionStorage.getItem(SDK_KEY)
  if (!raw)
    return null
  try {
    return JSON.parse(raw) as string
  }
  catch {
    return null
  }
}

let cached: URLSearchParams | undefined

/** Launch params from the URL, the navigation entry, or this tab's session storage. */
export function getRawLaunchParams(): URLSearchParams | undefined {
  if (cached)
    return cached
  const sources: Array<() => string | null | undefined> = [
    () => fromUrl(window.location.href),
    () => {
      const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      return entry && fromUrl(entry.name)
    },
    () => sessionStorage.getItem(OWN_KEY),
    // Not the SDK's slot: ensureSdkCanParse may have patched that copy, and the
    // initData sent to the backend must stay byte-for-byte what Telegram sent.
    () => sdkStoredUnpatched(),
  ]
  for (const source of sources) {
    let value: string | null | undefined
    try {
      value = source()
    }
    catch {
      continue
    }
    if (!value)
      continue
    const params = new URLSearchParams(value)
    if (params.get('tgWebAppData') && params.get('tgWebAppVersion') && params.get('tgWebAppPlatform')) {
      // Best effort (storage may be blocked): the params are cached in memory too.
      storageSet('session', OWN_KEY, value)
      cached = params
      return params
    }
  }
  return undefined
}

/** Raw initData for `Authorization: tma <initData>`. Empty outside Telegram. */
export function getInitDataRaw(): string {
  return getRawLaunchParams()?.get('tgWebAppData') ?? ''
}

export function getPlatform(): string {
  return getRawLaunchParams()?.get('tgWebAppPlatform') ?? 'unknown'
}

/** Telegram clients that run with a physical keyboard (launch param, not a width guess). */
export const DESKTOP_PLATFORMS = ['tdesktop', 'macos', 'weba', 'webk', 'web', 'unigram'] as const

/** True on Telegram Desktop, macOS and Web: amount and PIN screens hide the on-screen keypad. */
export function isDesktopPlatform(platform: string = getPlatform()): boolean {
  return (DESKTOP_PLATFORMS as readonly string[]).includes(platform)
}

export function getVersion(): string {
  return getRawLaunchParams()?.get('tgWebAppVersion') ?? '0.0'
}

function initDataParams(): URLSearchParams {
  return new URLSearchParams(getInitDataRaw())
}

/** The Telegram user from initData (camelCase, as the 1.x SDK returned it). */
export function getTelegramUser(): TelegramUser | undefined {
  const raw = initDataParams().get('user')
  if (!raw)
    return undefined
  try {
    const u = JSON.parse(raw)
    return {
      id: u.id,
      username: u.username,
      firstName: u.first_name,
      lastName: u.last_name,
      photoUrl: typeof u.photo_url === 'string' && u.photo_url.startsWith('https://') ? u.photo_url : undefined,
      languageCode: u.language_code,
      allowsWriteToPm: u.allows_write_to_pm === true,
    }
  }
  catch {
    return undefined
  }
}

/**
 * Identifies this launch: Telegram signs fresh initData each time the Mini App
 * opens (auth_date, plus query_id for inline/menu opens). Empty outside Telegram.
 */
export function getLaunchId(): string {
  const p = initDataParams()
  return [p.get('auth_date'), p.get('query_id')].filter(Boolean).join(':')
}

/** Telegram's start_param charset and length. */
const START_PARAM_RE = /^[\w-]{1,512}$/

function validStartParam(value: string | null | undefined): string | undefined {
  return value && START_PARAM_RE.test(value) ? value : undefined
}

/**
 * `?startapp=` in the page URL. Inline web_app buttons open
 * `<miniAppUrl>?startapp=<payload>` and Telegram sets no start_param for them.
 * The navigation entry keeps the launch URL after in-app redirects (passcode)
 * have dropped the query.
 */
function urlStartParam(): string | undefined {
  const sources: Array<() => string | undefined> = [
    () => window.location.search,
    () => {
      const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      return entry ? new URL(entry.name).search : undefined
    },
  ]
  for (const source of sources) {
    try {
      const search = source()
      const value = search ? new URLSearchParams(search).get('startapp') : null
      if (value)
        return validStartParam(value)
    }
    catch {
      // try the next source
    }
  }
  return undefined
}

/** Telegram's start_param first (initData, then tgWebAppStartParam), else the URL's `?startapp=`. */
export function getStartParam(): string | undefined {
  const telegram = initDataParams().get('start_param')
    ?? getRawLaunchParams()?.get('tgWebAppStartParam')
  if (telegram)
    return validStartParam(telegram)
  return urlStartParam()
}

/**
 * Makes the SDK able to parse launch params when the client omitted fields the
 * SDK requires (initData `signature`). Writes a patched copy into the SDK's
 * session storage slot. Returns false when this is not a Telegram launch.
 */
export function ensureSdkCanParse(): boolean {
  try {
    retrieveLaunchParams()
    return true
  }
  catch {
    const params = getRawLaunchParams()
    if (!params)
      return false
    const patched = new URLSearchParams(params)
    const initData = new URLSearchParams(patched.get('tgWebAppData') ?? '')
    if (!initData.has('signature'))
      initData.set('signature', '')
    patched.set('tgWebAppData', initData.toString())
    if (!storageSet('session', SDK_KEY, JSON.stringify(patched.toString())))
      return false
    storageSet('session', PATCHED_KEY, '1')
    try {
      retrieveLaunchParams()
      return true
    }
    catch (error) {
      console.error('[telegram] launch params are not parseable', error)
      return false
    }
  }
}
