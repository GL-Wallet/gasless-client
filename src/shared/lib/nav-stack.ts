/**
 * In-app navigation stack (Back everywhere, KEEP-LIST U13).
 *
 * `history.length` cannot tell whether Back has somewhere to go: the Telegram
 * webview starts at 1, a replace never grows it, and a reload keeps entries
 * the app no longer knows. This module mirrors the session's history entries
 * from wouter's patched pushState / replaceState events and popstate, so:
 * - `canGoBack()` is true only when the previous entry is one the app pushed;
 * - a replace keeps the parent (the replaced page is gone, its parent stays);
 * - with no in-app parent (a deep link, a reload, a flow that replaced its
 *   way in) Back goes to a synthetic parent (`parentOf`), never nowhere.
 *
 * `resolveBack()` is the one decision used by Telegram's BackButton, the iOS
 * edge swipe and in-page "back" buttons (all through motion.ts navigateBack).
 */
import { ROUTES } from '@/shared/constants/routes'
// Imported for its side effect too: wouter patches pushState/replaceState to
// dispatch the events read below.
import { navigate } from 'wouter/use-browser-location'

const here = () => `${window.location.pathname}${window.location.search}`

let entries: string[] = []
let pos = 0
let installed = false

function install() {
  if (installed || typeof window === 'undefined')
    return
  installed = true
  entries = [here()]
  pos = 0
  addEventListener('pushState', () => {
    entries = entries.slice(0, pos + 1)
    entries.push(here())
    pos = entries.length - 1
  })
  addEventListener('replaceState', () => {
    entries[pos] = here()
  })
  addEventListener('popstate', () => {
    const url = here()
    if (pos > 0 && entries[pos - 1] === url) {
      pos -= 1
      return
    }
    if (entries[pos + 1] === url) {
      pos += 1
      return
    }
    // history.go(-n): the nearest earlier entry with this URL.
    for (let i = pos - 1; i >= 0; i--) {
      if (entries[i] === url) {
        pos = i
        return
      }
    }
    // Unknown entry (history from before a reload): start over from here.
    entries = [url]
    pos = 0
  })
}
install()

/** True when the previous history entry was pushed by the app in this session. */
export function canGoBack(): boolean {
  return pos > 0
}

/** How many in-app entries lie before the current one. */
export function backDepth(): number {
  return pos
}

/** Test hook: forget every entry (the next navigation starts a new stack). */
export function resetNavStack() {
  entries = [here()]
  pos = 0
}

/** Tabs and the app lock: no Back (Telegram shows Close). */
const ROOTS: readonly string[] = [
  ROUTES.HOME,
  ROUTES.ACTIVITY,
  ROUTES.REFERRAL,
  ROUTES.APP_SETTINGS,
  ROUTES.PASSCODE_STARTUP,
]

function normalize(pathname: string) {
  const path = pathname.replace(/\/{2,}/g, '/')
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

/**
 * Root screens: no Back. `/wallet-setup` is the first-run root while there is
 * no wallet (its parent "/" would redirect straight back to it); reached from
 * the Wallets sheet it is an ordinary page with Back.
 */
export function isRootRoute(pathname: string, ctx: { hasWallet: boolean }): boolean {
  const path = normalize(pathname)
  if (ROOTS.includes(path))
    return true
  if (path === ROUTES.WALLET_SETUP && !ctx.hasWallet)
    return true
  return false
}

/**
 * Screens that end a flow: Back leaves the flow (Home) rather than stepping
 * into it again (a sent transfer's form, a finished setup's passcode).
 */
export function flowEndTarget(pathname: string, search: string): string | null {
  const path = normalize(pathname)
  const source = new URLSearchParams(search).get('source')
  if (path === ROUTES.TRANSACTION_IN_PROGRESS || path.startsWith(`${ROUTES.TRANSACTION_RESULT}/`) || path === ROUTES.TRANSACTION_RESULT)
    return ROUTES.HOME
  if ((path === ROUTES.WALLET_CREATION_SUCCESS || path === ROUTES.SETUP_CHECKLIST) && (source === 'post_create' || source === 'post_import'))
    return ROUTES.HOME
  return null
}

/** Where Back goes when the app has no in-app parent for this screen. */
export function parentOf(pathname: string): string {
  const path = normalize(pathname)
  let parent: string = ROUTES.HOME
  if (path.startsWith(`${ROUTES.SETTINGS_WALLET}/`))
    parent = ROUTES.SETTINGS_WALLET
  else if (path.startsWith('/settings/'))
    parent = ROUTES.APP_SETTINGS
  else if (path === ROUTES.REFERRAL_FRIENDS)
    parent = ROUTES.REFERRAL
  else if (path === ROUTES.PASSCODE_UPDATE)
    parent = ROUTES.SETTINGS_SECURITY
  else if (path === ROUTES.BACKUP_MNEMONIC || path === ROUTES.BACKUP_PRIVATE_KEY || path === ROUTES.WALLET_UPDATE || path === ROUTES.WALLET_CUSTOMIZATION)
    parent = ROUTES.SETTINGS_WALLET
  else if (path === ROUTES.CLOUD_STORAGE_DEBUG)
    parent = ROUTES.APP_SETTINGS
  else if (path === ROUTES.CHECKS_NEW)
    parent = ROUTES.CHECKS
  else if (path.startsWith(`${ROUTES.BATCH}/`) || path === ROUTES.CREATE_BATCH || path === ROUTES.PREPARE_BATCH || path.startsWith(ROUTES.UPDATE_BATCH))
    parent = ROUTES.BATCH
  else if (path === ROUTES.SEED_PHRASE_CONFIRMATION)
    parent = ROUTES.SEED_PHRASE
  else if (path.startsWith(`${ROUTES.TRANSACTION}/`))
    parent = ROUTES.ACTIVITY
  return parent === path ? ROUTES.HOME : parent
}

/**
 * Intercepts Back while a screen owns it (the passcode screens cancel the
 * pending authenticate(); a screen saving keys swallows Back). Returns true
 * when it handled Back. The latest registered is asked first.
 */
type BackInterceptor = () => boolean
const interceptors: BackInterceptor[] = []
export function setBackInterceptor(next: BackInterceptor): () => void {
  interceptors.push(next)
  return () => {
    const i = interceptors.lastIndexOf(next)
    if (i >= 0)
      interceptors.splice(i, 1)
  }
}

/** Swallows Back while `busy()` (e.g. keys being re-encrypted or saved). */
export function holdBackWhile(busy: () => boolean): () => void {
  return setBackInterceptor(busy)
}

export type BackAction
  = | { kind: 'handled' }
    | { kind: 'pop', to: string }
    | { kind: 'replace', to: string }

/** Decides what Back does on the current screen (no side effect except an interceptor's). */
export function resolveBack(): BackAction {
  for (let i = interceptors.length - 1; i >= 0; i--) {
    if (interceptors[i]())
      return { kind: 'handled' }
  }
  const end = flowEndTarget(window.location.pathname, window.location.search)
  if (end)
    return { kind: 'replace', to: end }
  // An explicit parent set by the opener (e.g. More opened from the settings button).
  const explicit = (window.history.state as { path?: unknown } | null)?.path
  if (typeof explicit === 'string' && explicit) {
    if (canGoBack() && entries[pos - 1] === explicit)
      return { kind: 'pop', to: explicit }
    return { kind: 'replace', to: explicit }
  }
  if (canGoBack())
    return { kind: 'pop', to: entries[pos - 1] }
  return { kind: 'replace', to: parentOf(window.location.pathname) }
}

/**
 * Runs right before Back navigates to `to` (a pop or a replace), so the app
 * can prepare what that screen shows (e.g. the first-run welcome on "/").
 */
type BeforeBack = (to: string) => void
let beforeBack: BeforeBack | null = null
export function setBeforeBack(next: BeforeBack | null): () => void {
  beforeBack = next
  return () => {
    if (beforeBack === next)
      beforeBack = null
  }
}
export function runBeforeBack(to: string) {
  try {
    beforeBack?.(to)
  }
  catch (error) {
    console.error('Back preparation failed:', error)
  }
}

/** Plain (no animation) form of Back, for callers outside motion.ts. */
export function applyBack(action: BackAction) {
  if (action.kind !== 'handled')
    runBeforeBack(action.to)
  if (action.kind === 'pop')
    window.history.back()
  else if (action.kind === 'replace')
    navigate(action.to, { replace: true })
}

const SHEET_KEY = '__reopenSheet'

/**
 * A sheet that opens a page: remember it on the current history entry, so
 * Back to this page opens the sheet again (useReopenSheet).
 */
export function rememberSheet(id: string) {
  const state = (window.history.state ?? {}) as Record<string, unknown>
  window.history.replaceState({ ...state, [SHEET_KEY]: id }, '')
}

/** True (once) when the current entry asks to re-open sheet `id`; clears the mark. */
export function takeSheetToReopen(id: string): boolean {
  const state = window.history.state as Record<string, unknown> | null
  if (!state || state[SHEET_KEY] !== id)
    return false
  const { [SHEET_KEY]: _drop, ...rest } = state
  window.history.replaceState(Object.keys(rest).length ? rest : null, '')
  return true
}
