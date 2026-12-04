import { beforeAll, describe, expect, it } from 'vitest'

/**
 * A tiny browser history for node: entries, pushState/replaceState, back()
 * with popstate, and global events (wouter patches pushState/replaceState on
 * import and dispatches "pushState"/"replaceState").
 */
const listeners = new Map<string, Set<() => void>>()
const stack: { url: string, state: unknown }[] = [{ url: '/', state: null }]
let index = 0
const location = { pathname: '/', search: '' }
function setUrl(url: string) {
  const u = new URL(url, 'http://x')
  location.pathname = u.pathname
  location.search = u.search
}
function fire(type: string) {
  for (const fn of listeners.get(type) ?? [])
    fn()
}
const history = {
  get state() {
    return stack[index].state
  },
  get length() {
    return stack.length
  },
  pushState(state: unknown, _: string, url?: string) {
    stack.splice(index + 1)
    stack.push({ url: url ?? stack[index].url, state })
    index++
    setUrl(stack[index].url)
  },
  replaceState(state: unknown, _: string, url?: string) {
    stack[index] = { url: url ?? stack[index].url, state }
    setUrl(stack[index].url)
  },
  back() {
    if (index === 0)
      return
    index--
    setUrl(stack[index].url)
    fire('popstate')
  },
}
Object.assign(globalThis, {
  window: globalThis,
  history,
  location,
  addEventListener: (type: string, fn: () => void) => {
    if (!listeners.has(type))
      listeners.set(type, new Set())
    listeners.get(type)!.add(fn)
  },
  removeEventListener: (type: string, fn: () => void) => listeners.get(type)?.delete(fn),
  dispatchEvent: (event: { type: string }) => {
    fire(event.type)
    return true
  },
})

let nav: typeof import('../nav-stack')
let navigate: (to: string, opts?: { replace?: boolean }) => void
beforeAll(async () => {
  nav = await import('../nav-stack')
  navigate = (await import('wouter/use-browser-location')).navigate
})

function go(to: string) {
  navigate(to)
}
function back() {
  const action = nav.resolveBack()
  nav.applyBack(action)
  return action
}
const here = () => `${location.pathname}${location.search}`

describe('nav stack', () => {
  it('a fresh entry has no in-app parent; Back goes to the synthetic parent', () => {
    nav.resetNavStack()
    navigate('/settings/language', { replace: true })
    expect(nav.canGoBack()).toBe(false)
    expect(back()).toEqual({ kind: 'replace', to: '/app-settings' })
    expect(here()).toBe('/app-settings')
  })

  it('push then Back pops (history.back), even when history.length says nothing', () => {
    navigate('/', { replace: true })
    nav.resetNavStack()
    go('/wallet-setup')
    expect(nav.canGoBack()).toBe(true)
    expect(back()).toEqual({ kind: 'pop', to: '/' })
    expect(here()).toBe('/')
    expect(nav.canGoBack()).toBe(false)
  })

  it('a replace keeps the parent: Home → setup → (replace) passcode → Back = Home', () => {
    navigate('/', { replace: true })
    nav.resetNavStack()
    go('/wallet-setup')
    navigate('/passcode-request', { replace: true })
    expect(nav.backDepth()).toBe(1)
    expect(back()).toEqual({ kind: 'pop', to: '/' })
  })

  it('the interceptor (passcode cancel) wins', () => {
    navigate('/passcode-setup', { replace: true })
    let asked = 0
    const off = nav.setBackInterceptor(() => {
      asked++
      return true
    })
    expect(back()).toEqual({ kind: 'handled' })
    expect(asked).toBe(1)
    off()
    expect(back().kind).not.toBe('handled')
  })

  it('a screen saving keys holds Back before the cancel is asked', () => {
    navigate('/passcode-setup', { replace: true })
    let cancels = 0
    let busy = true
    const offCancel = nav.setBackInterceptor(() => {
      cancels++
      return true
    })
    const offHold = nav.holdBackWhile(() => busy)
    expect(back()).toEqual({ kind: 'handled' })
    expect(cancels).toBe(0)
    busy = false
    expect(back()).toEqual({ kind: 'handled' })
    expect(cancels).toBe(1)
    offHold()
    offCancel()
  })

  it('flow ends leave the flow', () => {
    navigate('/', { replace: true })
    nav.resetNavStack()
    go('/wallet-transfer')
    go('/transaction-in-progress')
    expect(nav.resolveBack()).toEqual({ kind: 'replace', to: '/' })
    navigate('/setup-checklist?source=post_import', { replace: true })
    expect(nav.resolveBack()).toEqual({ kind: 'replace', to: '/' })
    navigate('/setup-checklist', { replace: true })
    expect(nav.resolveBack()).toEqual({ kind: 'pop', to: '/wallet-transfer' })
  })

  it('a sheet remembered on the entry re-opens once after Back', () => {
    navigate('/', { replace: true })
    nav.resetNavStack()
    nav.rememberSheet('wallets')
    go('/wallet-setup')
    expect(nav.takeSheetToReopen('wallets')).toBe(false)
    back()
    expect(nav.takeSheetToReopen('wallets')).toBe(true)
    expect(nav.takeSheetToReopen('wallets')).toBe(false)
  })
})

describe('roots and parents', () => {
  it('only the tabs, the app lock and the no-wallet chooser are roots', () => {
    for (const root of ['/', '/activity', '/referral', '/app-settings', '/passcode-startup'])
      expect(nav.isRootRoute(root, { hasWallet: true })).toBe(true)
    expect(nav.isRootRoute('/wallet-setup', { hasWallet: false })).toBe(true)
    expect(nav.isRootRoute('/wallet-setup', { hasWallet: true })).toBe(false)
    for (const page of ['/wallet-import', '/passcode-setup', '/passcode-request', '/seed-phrase', '/seed-phrase-confirmation', '/setup-checklist', '/add-to-home', '/transaction-result/x', '/referral/friends', '/settings/wallet/abc', '/a-route-added-later'])
      expect(nav.isRootRoute(page, { hasWallet: true }), page).toBe(false)
  })

  it('synthetic parents', () => {
    expect(nav.parentOf('/settings/wallet/abc')).toBe('/settings/wallet')
    expect(nav.parentOf('/settings/wallet')).toBe('/app-settings')
    expect(nav.parentOf('/referral/friends')).toBe('/referral')
    expect(nav.parentOf('/passcode-update')).toBe('/settings/security')
    expect(nav.parentOf('/checks/new')).toBe('/checks')
    expect(nav.parentOf('/transaction/abc')).toBe('/activity')
    expect(nav.parentOf('/wallet-import')).toBe('/')
    expect(nav.parentOf('/')).toBe('/')
  })
})
