/**
 * Mock mode entry (`npm run dev:mock`, spec 017). Loaded by main.tsx only when
 * `import.meta.env.DEV && import.meta.env.MODE === 'mock'`, so production builds
 * never contain it (and `noMockInBuild` in vite/dev-preview.ts fails the build if
 * they do).
 *
 * MSW handlers run in the page through @mswjs/interceptors (fetch + XHR), with no
 * service worker, so it works on plain http, with any certificate, in private
 * windows, and in Firefox and Chromium alike. (msw/native would do the same, but its
 * package exports refuse the "browser" condition.)
 */
import type { Scenario } from './scenarios'
import { BatchInterceptor } from '@mswjs/interceptors'
import { FetchInterceptor } from '@mswjs/interceptors/fetch'
import { XMLHttpRequestInterceptor } from '@mswjs/interceptors/XMLHttpRequest'
import { md5 } from 'js-md5'
import { getResponse } from 'msw'
import { readDevOptions, STORAGE_PREFIX } from '@/dev/telegram-env'
import { encrypt } from '@/shared/lib/crypto-js'
import i18n from '@/shared/lib/i18n'
import { addIncomingRow, addresses, MOCK_USER_ID } from './fixtures'
import { createHandlers, mockToggles } from './handlers'
import { getScenario, MOCK_MNEMONIC, MOCK_PIN } from './scenarios'

declare global {
  interface Window {
    /** Mock-mode handle for tests and the console. */
    __GASLESS_MOCK__?: { scenario: Scenario, pin: string, addresses: ReturnType<typeof addresses>, reset: () => void, simulateDeposit: (amount?: number) => string, toggles: typeof mockToggles }
  }
}

function put(key: string, value: unknown) {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value))
}

/** Removes this scenario's CloudStorage, so the next load starts from the seed. */
export function resetScenarioStorage() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(STORAGE_PREFIX))
      localStorage.removeItem(key)
  }
}

/** Seeds CloudStorage the way the app itself writes it (JSON strings). */
function seed(scenario: Scenario, lang: string | undefined) {
  const has = (key: string) => localStorage.getItem(STORAGE_PREFIX + key) !== null
  if (scenario.hasWallet && !has('wallet-storage')) {
    const { wallet } = addresses()
    put('wallet-storage', {
      activeIndex: 0,
      addresses: [{ name: 'Main wallet', address: wallet, balances: { TRX: 0, USDT: 0 }, encryptedMnemonic: encrypt(MOCK_MNEMONIC, MOCK_PIN) }],
    })
    put('passcode-storage', md5(MOCK_PIN))
    put('user-storage', MOCK_USER_ID)
    put('wallet-setup-status', { [wallet]: { origin: 'imported' } })
    put('settings-storage', { isBiometryEnabled: false, isNewest: false })
  }
  // The dev option owns the stored language only while it is set: clearing it ("Auto")
  // removes the language it wrote, so the app falls back to the browser language again.
  const marker = `${STORAGE_PREFIX}__dev-lang`
  let settings: Record<string, unknown> | undefined
  try {
    settings = JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}settings-storage`) ?? 'null') ?? undefined
  }
  catch {}
  if (lang) {
    put('settings-storage', { isBiometryEnabled: false, isNewest: true, ...settings, language: lang })
    localStorage.setItem(marker, lang)
  }
  else if (localStorage.getItem(marker)) {
    if (settings && settings.language === localStorage.getItem(marker)) {
      delete settings.language
      put('settings-storage', settings)
    }
    localStorage.removeItem(marker)
  }
}

export async function startMockApi() {
  const options = readDevOptions()
  const scenario = getScenario(options.scenario)

  // Intercept first: nothing below may reach a real network.
  const handlers = createHandlers(scenario)
  const interceptor = new BatchInterceptor({
    name: 'gasless-mock-api',
    interceptors: [new FetchInterceptor(), new XMLHttpRequestInterceptor()],
  })
  interceptor.on('request', async ({ request, controller }) => {
    const response = await getResponse(handlers, request)
    if (!response)
      return // same-origin files (Vite modules, locales): load normally
    if (response.type === 'error')
      controller.errorWith(new TypeError('Failed to fetch (mock: network error)'))
    else
      controller.respondWith(response)
  })
  interceptor.apply()

  if (new URLSearchParams(window.location.search).get('reset') === '1')
    resetScenarioStorage()
  seed(scenario, options.lang)
  if (options.lang)
    await i18n.changeLanguage(options.lang)

  window.__GASLESS_MOCK__ = {
    scenario,
    pin: MOCK_PIN,
    addresses: addresses(),
    toggles: mockToggles,
    reset: () => {
      resetScenarioStorage()
      window.location.reload()
    },
    simulateDeposit: amount => simulateDeposit(scenario, amount),
  }
  // eslint-disable-next-line no-console
  console.info(`[mock] Mock API on. Scenario "${scenario.id}". PIN ${MOCK_PIN}. Switch with ?scenario=<id> or the DEV panel.`)

  if (options.panel)
    void import('./panel').then(m => m.mountDevPanel(options, scenario))
}

/**
 * Dev panel "Simulate incoming 50 USDT": the mock chain now reports that much
 * more USDT for the wallet, and a hint tells an open Receive page to check at
 * once (it would also see it at its next 15 s poll).
 */
export function simulateDeposit(scenario: Scenario, amount = 50) {
  scenario.balances.USDT = Math.round((scenario.balances.USDT + amount) * 1e6) / 1e6
  // The history row too, so Home's "money arrived" finds a new incoming tx id.
  const txid = addIncomingRow(amount)
  window.dispatchEvent(new Event('gasless:deposit-hint'))
  window.dispatchEvent(new Event('gasless:refresh'))
  return txid
}
