import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@tma.js/sdk-react', () => ({ retrieveLaunchParams: vi.fn() }))

function memoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: k => map.get(k) ?? null,
    key: i => [...map.keys()][i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, String(v)) },
  }
}

/** Telegram launch hash; `startParam` goes into initData and/or tgWebAppStartParam. */
function tgHash(opts: { initDataStart?: string, hashStart?: string, authDate?: string, queryId?: string } = {}): string {
  const initData = new URLSearchParams({ user: '{"id":1}', auth_date: opts.authDate ?? '1', hash: 'x' })
  if (opts.queryId)
    initData.set('query_id', opts.queryId)
  if (opts.initDataStart)
    initData.set('start_param', opts.initDataStart)
  const p = new URLSearchParams({ tgWebAppData: initData.toString(), tgWebAppVersion: '8.0', tgWebAppPlatform: 'ios' })
  if (opts.hashStart)
    p.set('tgWebAppStartParam', opts.hashStart)
  return `#${p.toString()}`
}

async function launch(url: string, navigationUrl = url) {
  vi.resetModules()
  const u = new URL(url)
  vi.stubGlobal('window', { location: { href: u.href, search: u.search, hash: u.hash } })
  vi.stubGlobal('sessionStorage', memoryStorage())
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('performance', { getEntriesByType: () => [{ name: navigationUrl }] })
  return import('../launch')
}

async function load(url: string, navigationUrl = url) {
  return (await launch(url, navigationUrl)).getStartParam()
}

describe('getStartParam', () => {
  beforeEach(() => vi.unstubAllGlobals())
  afterEach(() => vi.unstubAllGlobals())

  it('is undefined without any start param', async () => {
    expect(await load(`https://app.test/${tgHash()}`)).toBeUndefined()
    expect(await load('https://app.test/')).toBeUndefined()
  })

  it('reads initData start_param, then tgWebAppStartParam', async () => {
    expect(await load(`https://app.test/${tgHash({ initDataStart: 'send', hashStart: 'receive' })}`)).toBe('send')
    expect(await load(`https://app.test/${tgHash({ hashStart: 'receive' })}`)).toBe('receive')
  })

  it('falls back to ?startapp= in the page URL (inline web_app buttons)', async () => {
    expect(await load(`https://app.test/?startapp=exchange${tgHash()}`)).toBe('exchange')
  })

  it('telegram start_param wins over the URL query', async () => {
    expect(await load(`https://app.test/?startapp=exchange${tgHash({ initDataStart: 'send' })}`)).toBe('send')
    expect(await load(`https://app.test/?startapp=exchange${tgHash({ hashStart: 'rewards' })}`)).toBe('rewards')
  })

  it('uses the launch URL when an in-app redirect dropped the query', async () => {
    expect(await load(`https://app.test/passcode-startup${tgHash()}`, `https://app.test/?startapp=payroll${tgHash()}`)).toBe('payroll')
  })

  it('rejects a query value outside the start_param charset', async () => {
    expect(await load(`https://app.test/?startapp=a%20b${tgHash()}`)).toBeUndefined()
    expect(await load(`https://app.test/?startapp=${'x'.repeat(513)}`)).toBeUndefined()
  })
})

describe('getLaunchId', () => {
  beforeEach(() => vi.unstubAllGlobals())
  afterEach(() => vi.unstubAllGlobals())

  it('is auth_date plus query_id, and differs between launches', async () => {
    const a = (await launch(`https://app.test/?startapp=send${tgHash({ authDate: '1700000000', queryId: 'AAH1' })}`)).getLaunchId()
    const b = (await launch(`https://app.test/?startapp=send${tgHash({ authDate: '1700000060' })}`)).getLaunchId()
    expect(a).toBe('1700000000:AAH1')
    expect(b).toBe('1700000060')
  })
  it('is empty outside Telegram', async () => {
    expect((await launch('https://app.test/?startapp=send')).getLaunchId()).toBe('')
  })
})
