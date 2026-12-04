/**
 * Dev panel for mock mode (spec 017): scenario, theme, platform, language and
 * viewport. Plain DOM in a shadow root, so app styles and the panel never mix.
 * Hidden with `?panel=0` (screenshots) or the × button; Alt+Shift+D toggles it.
 */
import type { DevOptions } from '@/dev/telegram-env'
import type { Scenario } from './scenarios'
import { resetScenarioStorage } from '.'
import { simulateIncoming } from './fixtures'
import { MOCK_PIN, SCENARIOS } from './scenarios'

const CHOICES = {
  theme: [['', 'System'], ['light', 'Light'], ['dark', 'Dark']],
  platform: [['', 'Auto'], ['ios', 'iOS'], ['android', 'Android'], ['tdesktop', 'Desktop']],
  lang: [['', 'Auto'], ['en', 'English'], ['ru', 'Русский'], ['uk', 'Українська']],
  vp: [['', 'Full window'], ['390x844', 'iPhone 390×844'], ['360x780', 'Android 360×780'], ['412x915', 'Pixel 412×915'], ['320x568', 'Small 320×568']],
} as const

function select(name: string, key: string, value: string, options: ReadonlyArray<readonly [string, string]>) {
  const opts = options.map(([v, label]) => `<option value="${v}"${v === value ? ' selected' : ''}>${label}</option>`).join('')
  return `<label>${name}<select data-key="${key}">${opts}</select></label>`
}

export function mountDevPanel(options: DevOptions, scenario: Scenario) {
  if (document.getElementById('gasless-dev-panel'))
    return
  const host = document.createElement('div')
  host.id = 'gasless-dev-panel'
  host.setAttribute('data-tma-mock', '')
  // Above the app, below the error overlay. Fixed to the window even inside a phone frame.
  // A tiny see-through pill in the bottom-left corner, just above the safe area: it never
  // sits over a title (it used to cover the top-left of every screen).
  host.style.cssText = 'position:fixed;left:4px;bottom:calc(env(safe-area-inset-bottom, 0px) + 1px);z-index:2147483646;'
  const root = host.attachShadow({ mode: 'open' })
  const scenarioOptions = Object.values(SCENARIOS).map(s => [s.id, s.label] as const)
  root.innerHTML = `
<style>
  :host{all:initial}
  .pill{font:600 9px/1 system-ui,sans-serif;letter-spacing:.02em;background:rgb(255 159 10 / .55);color:#000;border:0;border-radius:999px;padding:2px 5px;cursor:pointer;opacity:.6}
  .pill:hover{opacity:1}
  .card{display:none;font:12px/1.3 system-ui,sans-serif;color:#eee;background:#1c1c1e;border:1px solid #444;border-radius:12px;padding:10px;width:220px;box-shadow:0 8px 30px #0008}
  .open .card{display:block}.open .pill{display:none}
  label{display:flex;flex-direction:column;gap:3px;margin:0 0 7px;color:#aaa}
  select{font:13px system-ui;background:#2c2c2e;color:#fff;border:1px solid #555;border-radius:6px;padding:4px}
  .row{display:flex;gap:6px;margin-top:4px}
  button.b{flex:1;font:600 12px system-ui;border:0;border-radius:6px;padding:6px;cursor:pointer;background:#3a3a3c;color:#fff}
  .head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:600}
  code{background:#000;padding:1px 4px;border-radius:4px;color:#ffd60a}
</style>
<div class="wrap">
  <button class="pill" title="Mock mode dev panel (Alt+Shift+D)">DEV · ${scenario.id}</button>
  <div class="card" role="dialog" aria-label="Dev panel">
    <div class="head"><span>Mock mode</span><button class="b" data-act="close" style="flex:0 0 auto">×</button></div>
    ${select('Scenario', 'scenario', scenario.id, scenarioOptions)}
    ${select('Theme', 'theme', options.theme ?? '', CHOICES.theme)}
    ${select('Platform', 'platform', options.platform ?? '', CHOICES.platform)}
    ${select('Language', 'lang', options.lang ?? '', CHOICES.lang)}
    ${select('Viewport', 'vp', options.viewport ?? '', CHOICES.vp)}
    <div>PIN <code>${MOCK_PIN}</code></div>
    <div class="row"><button class="b" data-act="incoming" title="A new incoming transfer lands now (money arrived)">Simulate incoming 50 USDT</button></div>
    <div class="row"><button class="b" data-act="reset" title="Clear this scenario's wallet and settings">Reset data</button><button class="b" data-act="hide" title="Hide until reload">Hide</button></div>
  </div>
</div>`
  const wrap = root.querySelector('.wrap')!
  root.querySelector('.pill')!.addEventListener('click', () => wrap.classList.add('open'))
  root.querySelector('[data-act=close]')!.addEventListener('click', () => wrap.classList.remove('open'))
  root.querySelector('[data-act=hide]')!.addEventListener('click', () => host.remove())
  root.querySelector('[data-act=incoming]')!.addEventListener('click', () => {
    simulateIncoming(scenario)
    wrap.classList.remove('open')
  })
  root.querySelector('[data-act=reset]')!.addEventListener('click', () => {
    resetScenarioStorage()
    window.location.assign('/')
  })
  root.querySelectorAll('select').forEach((el) => {
    el.addEventListener('change', () => {
      const key = el.dataset.key!
      const params = new URLSearchParams({ [key]: el.value })
      // Another scenario has its own storage and start screen: begin at Home.
      const path = key === 'scenario' ? '/' : window.location.pathname
      window.location.assign(`${path}?${params.toString()}`)
    })
  })
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.code === 'KeyD')
      host.style.display = host.style.display === 'none' ? '' : 'none'
  })
  // Taps on the panel must not count as "outside clicks" that close app drawers.
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'focusin'])
    host.addEventListener(type, e => e.stopPropagation())
  document.documentElement.appendChild(host)
}
