/**
 * Renders the bot images from HTML with Playwright (DPR 1, exact sizes):
 *   welcome-{en,ru,uk}.jpg  1280x720   profile-640.{png,jpg}  640x640 (copied from avatar option A)
 *   description-640x360.png            splash-icon.png  512x512
 *   preview.png (contact sheet of all of them)
 * Needs captures from capture.mjs (src/captures/<lang>/*.png) and the SVGs from logo.mjs.
 * Usage: node docs/marketing/bot/src/compose.mjs   (run from the repo root)
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { GOLD_STOPS, logoSvg, splashTileSvg } from './logo.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const BOT = join(HERE, '..')
const CAP = join(HERE, 'captures')
const TMP = join(HERE, '.html') // scratch HTML, safe to delete
mkdirSync(TMP, { recursive: true })

// Brand (profile photo option A): solid near-black, white logo, the app's gold Telegram Stars.
const BG = '#0B0B0F'
const FONT = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Helvetica Neue", Arial, sans-serif`
const LOGO = logoSvg({ a: '#ffffff', b: BG })
const GOLD = `<linearGradient id="g" x1="0" y1="0" x2="0" y2="1">${GOLD_STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
// A gold star (the app's, with its highlight) of size s px centred at (x, y).
const star = (x, y, s, o = 1) => `<svg viewBox="0 0 24 24" style="position:absolute;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;overflow:visible;opacity:${o}"><defs>${GOLD}</defs>`
  + `<path d="M12 2.6l2.75 5.82 6.4.78-4.72 4.4 1.24 6.33L12 16.84l-5.67 3.09 1.24-6.33-4.72-4.4 6.4-.78z" fill="url(#g)" stroke="url(#g)" stroke-width="1.6" stroke-linejoin="round"/>`
  + `<ellipse cx="10.4" cy="8.6" rx="1.5" ry="2.3" transform="rotate(25 10.4 8.6)" fill="#fff" opacity=".75"/></svg>`

const COPY = {
  en: { h: 'USDT transfers<br>for about <em>$1</em>', s: 'Roughly half the usual<br>TRON fee.<br>Your keys, your wallet.' },
  ru: { h: 'Переводы USDT<br>примерно за&nbsp;<em>$1</em>', s: 'Около половины обычной<br>комиссии TRON.<br>Ваши ключи — ваш кошелёк.' },
  uk: { h: 'Перекази USDT<br>приблизно за&nbsp;<em>$1</em>', s: 'Близько половини звичайної<br>комісії TRON.<br>Ваші ключі — ваш гаманець.' },
}

const BASE_CSS = `*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;overflow:hidden}
body{background:${BG};font-family:${FONT};color:#fff;-webkit-font-smoothing:antialiased;position:relative}
.logo svg{display:block;width:100%;height:auto}
.phone{position:absolute;border-radius:var(--r);padding:var(--b);background:linear-gradient(145deg,#3a3d45,#15171c 40%,#2a2c33);
  box-shadow:0 0 0 1px rgba(255,255,255,.08) inset,0 30px 80px rgba(0,0,0,.65),0 0 0 1px rgba(0,0,0,.6)}
.phone .scr{width:100%;height:100%;border-radius:calc(var(--r) - var(--b));overflow:hidden;background:#000;position:relative}
.phone .scr img{display:block;width:100%;height:auto}
.phone .island{position:absolute;top:calc(var(--b) + 2.2%);left:50%;transform:translateX(-50%);width:30%;height:3.6%;max-height:26px;border-radius:99px;background:#000;z-index:2}
`

// A phone showing a 390x844 capture (top-aligned); w = outer width, h = outer height (default full aspect).
function phone({ img, x, y, w, h, z = 1, extra = '' }) {
  const b = Math.round(w * 0.035)
  const r = Math.round(w * 0.16)
  const hh = h ?? Math.round((w - 2 * b) * 844 / 390 + 2 * b)
  return `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--b:${b}px;--r:${r}px;z-index:${z};${extra}">
    <div class="scr"><img src="file://${img}"></div><div class="island"></div></div>`
}

function welcome(lang) {
  const c = COPY[lang]
  const cap = n => join(CAP, lang, `${n}.png`)
  return `<style>${BASE_CSS}
  .txt{position:absolute;left:76px;top:0;bottom:0;width:600px;display:flex;flex-direction:column;justify-content:center}
  .logo{width:200px;margin-bottom:54px}
  h1{font-size:68px;line-height:1.04;font-weight:800;letter-spacing:-.035em}
  h1 em{font-style:normal;color:#5b8cff}
  p{margin-top:26px;font-size:30px;line-height:1.25;font-weight:500;color:rgba(255,255,255,.66);letter-spacing:-.015em}
  .txt{z-index:2}
  </style>
  ${star(70, 96, 34)}${star(612, 92, 22, .9)}${star(1232, 40, 26, .9)}${star(1250, 520, 18, .8)}
  <div class="txt"><div class="logo">${LOGO}</div><h1>${c.h}</h1><p>${c.s}</p></div>
  ${phone({ img: cap('send'), x: 652, y: 150, w: 250, z: 1, extra: 'opacity:.96' })}
  ${phone({ img: cap('receive'), x: 1018, y: 150, w: 250, z: 1, extra: 'opacity:.96' })}
  ${phone({ img: cap('home'), x: 818, y: 44, w: 300, z: 3 })}`
}

function description() {
  return `<style>${BASE_CSS}
  .txt{position:absolute;left:40px;top:0;bottom:0;width:330px;display:flex;flex-direction:column;justify-content:center}
  .logo{width:132px;margin-bottom:30px}
  h1{font-size:38px;line-height:1.06;font-weight:800;letter-spacing:-.03em}
  h1 em{font-style:normal;color:#5b8cff}
  p{margin-top:14px;font-size:21px;line-height:1.25;font-weight:500;color:rgba(255,255,255,.66)}
  </style>
  ${star(32, 64, 22)}${star(360, 40, 16, .9)}
  <div class="txt"><div class="logo">${LOGO}</div><h1>USDT transfers<br>for about <em>$1</em></h1><p>Roughly half the usual<br>TRON fee.</p></div>
  ${phone({ img: join(CAP, 'en', 'home.png'), x: 392, y: 34, w: 220, h: 360 })}`
}

function splash() {
  return `<style>html,body{margin:0;width:512px;height:512px;background:transparent}svg{display:block;width:512px;height:512px}</style>
  ${splashTileSvg()}`
}

const browser = await chromium.launch()
async function render(name, html, w, h, opts = {}) {
  const file = join(TMP, `${name}.html`)
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><body>${html}`)
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  await page.goto(`file://${file}`)
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
  await page.waitForTimeout(200)
  const out = join(BOT, opts.out ?? name)
  await page.screenshot({ path: out, type: out.endsWith('.jpg') ? 'jpeg' : 'png', quality: out.endsWith('.jpg') ? 86 : undefined, omitBackground: !!opts.transparent })
  await page.close()
  console.log('ok', out)
}

for (const lang of ['en', 'ru', 'uk']) await render(`welcome-${lang}.jpg`, welcome(lang), 1280, 720)
// The profile photo is avatar option A (avatars.mjs); the JPG is what setMyProfilePhoto takes.
for (const ext of ['png', 'jpg']) copyFileSync(join(BOT, 'avatar-options', `A-black.${ext}`), join(BOT, `profile-640.${ext}`))
await render('description-640x360.png', description(), 640, 360)
await render('splash-icon.png', splash(), 512, 512, { transparent: true })

// Contact sheet: everything at DPR 1, the profile also shown as Telegram's circle.
const f = n => `file://${join(BOT, n)}`
const sheet = `<style>body{margin:0;background:#1c1c1e;font:600 14px ${FONT};color:#aaa;padding:24px;width:2640px}
  .row{display:flex;gap:24px;align-items:flex-start;margin-bottom:24px} figure{margin:0} figcaption{margin-top:8px}
  img{display:block} .chk{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/20px 20px}</style>
  <div class="row">${['en', 'ru', 'uk'].map(l => `<figure><img src="${f(`welcome-${l}.jpg`)}" width="853" height="480"><figcaption>welcome-${l}.jpg 1280x720 (shown 2/3)</figcaption></figure>`).join('')}</div>
  <div class="row">
  <figure><img src="${f('profile-640.png')}" width="480" height="480"><figcaption>profile-640.png (3/4)</figcaption></figure>
  <figure><img src="${f('profile-640.png')}" width="480" height="480" style="border-radius:50%"><figcaption>as a circle</figcaption></figure>
  <figure><img src="${f('profile-640.png')}" width="64" height="64" style="border-radius:50%"><figcaption>64 px</figcaption></figure>
  <figure><img src="${f('description-640x360.png')}" width="640" height="360"><figcaption>description-640x360.png 1:1</figcaption></figure>
  <figure><img class="chk" src="${f('splash-icon.png')}" width="240" height="240"><figcaption>splash-icon on #efeff4 / #000</figcaption>
    <div style="display:flex;gap:8px;margin-top:8px"><div style="background:#efeff4;padding:16px"><img src="${f('splash-icon.svg')}" width="88" height="88"></div><div style="background:#000;padding:16px"><img src="${f('splash-icon.svg')}" width="88" height="88"></div></div></figure>
  </div>`
const file = join(TMP, 'preview.html')
writeFileSync(file, `<!doctype html><meta charset="utf-8"><body>${sheet}`)
const page = await browser.newPage({ viewport: { width: 2688, height: 600 }, deviceScaleFactor: 1 })
await page.goto(`file://${file}`)
await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
await page.screenshot({ path: join(BOT, 'preview.png'), fullPage: true })
console.log('ok preview.png')
await browser.close()
process.exit(0)
