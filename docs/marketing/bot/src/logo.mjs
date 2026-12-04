/**
 * Turns the original GAS|LESS logo (src/shared/ui/logo/logo-dark.tsx) into standalone SVGs.
 * The paths are read from the component source, never redrawn; only the `translate()`
 * wrappers are baked into the coordinates (every command there is absolute M/L/C/Z).
 *   logo-dark.svg / logo-light.svg  the two original colourways, cropped like the app splash
 *   splash-icon.svg                 BotFather loading icon: #0B0B0F rounded tile, white logo, gold star
 * Usage: node docs/marketing/bot/src/logo.mjs   (run from the repo root)
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '../../../..')
const BOT = join(HERE, '..')
export const ACCENT = '#2f6bea'

const src = readFileSync(join(ROOT, 'src/shared/ui/logo/logo-dark.tsx'), 'utf8')

// Path data of a <path d> after its nearest enclosing translate().
function bake(d, tx, ty) {
  let i = 0
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const v = Number(n) + (i++ % 2 === 0 ? tx : ty)
    return String(Math.round(v * 1000) / 1000)
  }).replace(/\s+/g, ' ').trim()
}
const glyphs = [...src.matchAll(/translate\(([\d.]+),\s*([\d.]+)\)">\s*<g>\s*<path d="([^"]+)"/g)]
  .map(m => bake(m[3], Number(m[1]), Number(m[2])))
if (glyphs.length !== 7) throw new Error(`expected 7 glyphs, got ${glyphs.length}`)
const box = /fill="#fbfbfb60"\s*d="([^"]+)"/.exec(src)[1].replace(/\s+/g, ' ').trim()
export const GAS = glyphs.slice(0, 3) // G, A, S
export const LESS = glyphs.slice(3) // L, E, S, S (rotated letters inside the box)
export const BOX = box
export const CROP = '60 120 256 134' // the app's own logo crop (WelcomeHero / splash)

export function logoSvg({ a, aOpacity = 1, b, viewBox = CROP, extra = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${extra}>`
    + `<g fill="${a}" fill-opacity="${aOpacity}">${[...GAS, BOX].map(d => `<path d="${d}"/>`).join('')}</g>`
    + `<g fill="${b}">${LESS.map(d => `<path d="${d}"/>`).join('')}</g></svg>\n`
}
/** One colour, LESS knocked out of the box: shows the background through it, like both originals. */
export function knockoutSvg({ fill, viewBox = CROP, extra = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${extra}>`
    + `<path fill="${fill}" fill-rule="evenodd" d="${[...GAS, BOX, ...LESS].join(' ')}"/></svg>\n`
}

// The app's Telegram Star (index.html boot splash), as absolute points in a 24-unit box.
const STAR_PTS = [[12, 2.6], [14.75, 8.42], [21.15, 9.2], [16.43, 13.6], [17.67, 19.93], [12, 16.84], [6.33, 19.93], [7.57, 13.6], [2.85, 9.2], [9.25, 8.42]]
export const GOLD_STOPS = [['0', '#ffe066'], ['.55', '#ffb820'], ['1', '#f28a0c']]
const r = v => Math.round(v * 100) / 100
export function starPath(cx, cy, size) {
  const k = size / 24
  return `M ${STAR_PTS.map(([x, y]) => `${r(cx + (x - 12) * k)} ${r(cy + (y - 11.3) * k)}`).join(' L ')} Z`
}
// Whole logo baked to absolute coordinates: width w, centred at (cx, cy). Logo tight box x 68..312, y 125..250.
function placed(d, k, ox, oy) {
  let i = 0
  return d.replace(/-?\d+(?:\.\d+)?/g, n => String(r(i++ % 2 === 0 ? ox + (Number(n) - 68) * k : oy + (Number(n) - 125) * k)))
}
/**
 * Mini App loading icon in the profile photo's style (option A): a #0B0B0F rounded tile, the logo
 * with GAS + box in white and LESS in the tile colour, one gold star. Plain paths only (no
 * transforms, masks or gradients), so it reads on any loading background.
 */
export function splashTileSvg() {
  const w = 372, k = w / 244, cx = 256, cy = 266
  const ox = cx - w / 2, oy = cy - (125 * k) / 2
  const white = [...GAS, BOX].map(d => placed(d, k, ox, oy)).join(' ')
  const less = LESS.map(d => placed(d, k, ox, oy)).join(' ')
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
    + '<rect width="512" height="512" rx="114" fill="#0B0B0F"/>'
    + `<path fill="#ffffff" d="${white}"/><path fill="#0B0B0F" d="${less}"/>`
    + `<path fill="#ffb820" stroke="#ffb820" stroke-width="3.4" stroke-linejoin="round" d="${starPath(92, 120, 50)}"/></svg>\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Original colourways (logo-dark: #fbfbfb60 + #222222, logo-light: #2b2b2b + #e6e6dd).
  writeFileSync(join(BOT, 'logo-dark.svg'), logoSvg({ a: '#fbfbfb', aOpacity: 0.376, b: '#222222' }))
  writeFileSync(join(BOT, 'logo-light.svg'), logoSvg({ a: '#2b2b2b', b: '#e6e6dd' }))
  writeFileSync(join(BOT, 'splash-icon.svg'), splashTileSvg())
  console.log('wrote logo-dark.svg, logo-light.svg, splash-icon.svg')
}
