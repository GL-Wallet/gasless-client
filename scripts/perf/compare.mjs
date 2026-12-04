#!/usr/bin/env node
/**
 * Markdown before/after table from two harness reports (or one, for the baseline).
 *   node scripts/perf/compare.mjs docs/perf/baseline-chromium.json docs/perf/after-chromium.json
 */
import { readFileSync } from 'node:fs'
import process from 'node:process'

const [beforePath, afterPath] = process.argv.slice(2)
const load = p => JSON.parse(readFileSync(p, 'utf8'))
const before = load(beforePath)
const after = afterPath ? load(afterPath) : undefined

function cell(b, a, unit = '') {
  if (a === undefined)
    return `${b ?? '–'}${unit}`
  return `${b ?? '–'} → **${a ?? '–'}**${unit}`
}

for (const engine of Object.keys(before.engines)) {
  const B = before.engines[engine]
  const A = after?.engines[engine]
  console.log(`\n#### ${engine}${engine === 'chromium' ? ` (CPU ${before.throttle}x)` : ' (iPhone 14 descriptor, unthrottled)'}\n`)
  console.log('| Scenario | p95 frame ms | % frames > 20 ms | % > 33 ms | long tasks (>100 ms) | React renders / commits | style + layout ms | paint + raster ms |')
  console.log('|---|---|---|---|---|---|---|---|')
  for (const name of Object.keys(B)) {
    if (name === 'nav')
      continue
    const b = B[name]
    const a = A?.[name]
    const lt = r => r && (r.longtasks === null ? `≥50 ms frames ${r.long50}` : `${r.longtasks} (${r.longtasks100})`)
    const sl = r => r && r.styleMs !== undefined ? Math.round(r.styleMs + r.layoutMs) : '–'
    const pr = r => r && r.paintMs !== undefined ? Math.round(r.paintMs + r.rasterMs) : '–'
    const rc = r => r && `${r.rendered} / ${r.commits}`
    console.log(`| ${name} | ${cell(b.p95, a?.p95)} | ${cell(b.over16, a?.over16)} | ${cell(b.over33, a?.over33)} | ${cell(lt(b), a && lt(a))} | ${cell(rc(b), a && rc(a))} | ${cell(sl(b), a && sl(a))} | ${cell(pr(b), a && pr(a))} |`)
  }
  if (B.nav) {
    console.log('\n| Navigation (median of 3) | tap → first frame ms | tap → settled ms | frames > 20 ms | worst frame ms |')
    console.log('|---|---|---|---|---|')
    for (const k of Object.keys(B.nav)) {
      const b = B.nav[k]
      const a = A?.nav?.[k]
      console.log(`| ${k}${b.viewTransition ? ' (VT)' : ''}${a && a.viewTransition !== b.viewTransition ? (a.viewTransition ? ' → VT' : ' → no VT') : ''} | ${cell(b.response, a?.response)} | ${cell(b.end, a?.end)} | ${cell(b.dropped, a?.dropped)} | ${cell(b.maxFrame, a?.maxFrame)} |`)
    }
  }
}
