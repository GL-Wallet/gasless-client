/**
 * Bot profile photo options (640x640, PNG + JPG) and a circle-crop contact sheet.
 * Letterforms are the original GAS|LESS paths (via logo.mjs, read from logo-dark.tsx); only colour and scale change.
 * The stars are the app's own Telegram Star (index.html boot splash: path + #glb-gold gradient).
 *   A  near-black, white logo, gold stars       B  Telegram blue linear gradient, white logo
 *   C  "G" monogram, white on black, gold star  D  white, the light-theme logo, gold star
 * Usage: node docs/marketing/bot/src/avatars.mjs   (run from the repo root)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { BOX, GAS, LESS } from './logo.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'avatar-options')
const TMP = join(HERE, '.html') // scratch HTML, safe to delete
mkdirSync(OUT, { recursive: true })
mkdirSync(TMP, { recursive: true })

const STAR = 'M12 2.6l2.75 5.82 6.4.78-4.72 4.4 1.24 6.33L12 16.84l-5.67 3.09 1.24-6.33-4.72-4.4 6.4-.78z'
const GOLD = '<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset=".55" stop-color="#ffb820"/><stop offset="1" stop-color="#f28a0c"/></linearGradient>'
// A star centred at (cx, cy) in 640-space, size s px.
const star = (cx, cy, s) => `<g transform="translate(${cx - s / 2} ${cy - s / 2}) scale(${s / 24})"><path d="${STAR}" fill="url(#gold)" stroke="url(#gold)" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="10.4" cy="8.6" rx="1.5" ry="2.3" transform="rotate(25 10.4 8.6)" fill="#fff" opacity=".75"/></g>`

// Logo tight box (logo units): x 68..312, y 125..250 → 244 x 125.
const LX = 68, LY = 125, LW = 244, LH = 125
// Places the whole logo, width w, centred at (cx, cy); a = GAS + box colour, b = LESS colour (null = knocked out).
function logo(w, cx, cy, a, b) {
  const k = w / LW
  const t = `translate(${cx - w / 2} ${cy - (LH * k) / 2}) scale(${k}) translate(${-LX} ${-LY})`
  if (!b) return `<path transform="${t}" fill="${a}" fill-rule="evenodd" d="${[...GAS, BOX, ...LESS].join(' ')}"/>`
  return `<g transform="${t}"><g fill="${a}">${[...GAS, BOX].map(d => `<path d="${d}"/>`).join('')}</g><g fill="${b}">${LESS.map(d => `<path d="${d}"/>`).join('')}</g></g>`
}
// The G alone (logo units x 70.3..124.3, y 128.6..239.5), height h, centred at (cx, cy).
function letterG(h, cx, cy, fill) {
  const k = h / 110.9
  const t = `translate(${cx - (54 * k) / 2} ${cy - h / 2}) scale(${k}) translate(-70.3 -128.6)`
  return `<path transform="${t}" fill="${fill}" d="${GAS[0]}"/>`
}

const svg = (bg, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"><defs>${GOLD}${defs}</defs>${bg}${body}</svg>`
const OPTIONS = {
  'A-black': svg('<rect width="640" height="640" fill="#0B0B0F"/>',
    logo(520, 320, 330, '#ffffff', '#0B0B0F') + star(112, 166, 72) + star(540, 486, 50)),
  'B-blue': svg('<rect width="640" height="640" fill="url(#tg)"/>',
    logo(540, 320, 320, '#ffffff', null),
    '<linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2AABEE"/><stop offset="1" stop-color="#229ED9"/></linearGradient>'),
  'C-monogram': svg('<rect width="640" height="640" fill="#0B0B0F"/>',
    letterG(380, 308, 330, '#ffffff') + star(470, 172, 96)),
  'D-white': svg('<rect width="640" height="640" fill="#ffffff"/>',
    logo(520, 320, 330, '#2b2b2b', '#ffffff') + star(112, 166, 72) + star(540, 486, 50)),
}

const browser = await chromium.launch()
for (const [name, s] of Object.entries(OPTIONS)) {
  writeFileSync(join(OUT, `${name}.svg`), s)
  const page = await browser.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 })
  await page.setContent(`<style>html,body{margin:0}</style>${s}`)
  await page.screenshot({ path: join(OUT, `${name}.png`) })
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 92 })
  await page.close()
  console.log('ok', name)
}

// Sheet: each option as a circle at 160/80/40 px in a Telegram chat-list row, light and dark.
const names = Object.keys(OPTIONS)
const row = (n, bg, fg, sub) => `<div style="background:${bg};display:flex;align-items:center;gap:18px;padding:14px 18px;border-radius:12px">
  ${[160, 80, 40].map(s => `<img src="file://${join(OUT, `${n}.png`)}" width="${s}" height="${s}" style="border-radius:50%;flex:none">`).join('')}
  <div><div style="font:600 15px -apple-system,sans-serif;color:${fg}">Gasless Wallet</div><div style="font:400 14px -apple-system,sans-serif;color:${sub}">bot</div></div></div>`
const sheet = `<body style="margin:0;padding:20px;background:#888;width:1120px;font:600 15px -apple-system,sans-serif">
  ${names.map(n => `<div style="color:#fff;margin:6px 0">${n}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">
    ${row(n, '#ffffff', '#000', '#8e8e93')}${row(n, '#17212b', '#fff', '#708499')}</div>`).join('')}</body>`
const file = join(TMP, 'avatar-sheet.html')
writeFileSync(file, `<!doctype html><meta charset="utf-8">${sheet}`)
const page = await browser.newPage({ viewport: { width: 1160, height: 400 }, deviceScaleFactor: 1 })
await page.goto(`file://${file}`)
await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
await page.screenshot({ path: join(OUT, 'sheet.png'), fullPage: true })
console.log('ok sheet.png')
await browser.close()
process.exit(0)
