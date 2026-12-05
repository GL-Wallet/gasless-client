#!/usr/bin/env node
/**
 * Markdown tables from harness reports. Paste the output into docs/perf/*.md.
 *
 *   # before/after (two reports)
 *   node scripts/perf/compare.mjs before.json after.json
 *
 *   # one baseline, or many runs of the same state: --merge takes the median of
 *   # every scenario and prints the min-max spread, so parallel/sharded runs reduce
 *   # into one table (map-reduce friendly: N files in, one markdown table out).
 *   node scripts/perf/compare.mjs --merge r1.json r2.json r3.json
 *
 *   # add the startup chunk table from a build (parses <dir>/index.html)
 *   node scripts/perf/compare.mjs --merge --dist dist-perf r1.json r2.json
 *
 * `--out report.md` writes the file instead of stdout.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { gzipSync } from 'node:zlib'

const argv = process.argv.slice(2)
const flag = name => argv.includes(`--${name}`)
const opt = (name) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}
const FILES = argv.filter((a, i) => !a.startsWith('--') && !['--out', '--dist'].includes(argv[i - 1]))
const MERGE = flag('merge')
const OUT = opt('out')
const DIST = opt('dist')
if (!FILES.length) {
  console.error('usage: compare.mjs [--merge] [--out FILE] [--dist dist-perf] report.json [report2.json]')
  process.exit(2)
}

const reports = FILES.map((f) => {
  try {
    return JSON.parse(readFileSync(f, 'utf8'))
  }
  catch (error) {
    console.error(`cannot read ${f}: ${error.message}`)
    process.exit(2)
  }
})

const lines = []
const print = (s = '') => lines.push(s)
const num = (v, digits = 1) => (v === null || v === undefined ? '–' : `${Math.round(v * 10 ** digits) / 10 ** digits}`)
const median = (xs) => {
  const v = xs.filter(x => typeof x === 'number').sort((a, b) => a - b)
  return v.length ? v[Math.floor(v.length / 2)] : null
}

/** One row per recorded window (nav is a set of latencies instead). */
const SCENARIO_COLUMNS = [
  ['p50', num],
  ['p95', num],
  ['p99', num],
  ['max', num],
  ['over16', v => `${num(v)}%`],
  ['over33', v => `${num(v)}%`],
  ['longtasks', v => (v === null || v === undefined ? '–' : String(v))],
  ['loafCount', v => (v === null || v === undefined ? 'n/a' : String(v))],
  ['loafWorstMs', v => (v === null || v === undefined ? 'n/a' : num(v, 0))],
  ['loafBlockingMs', v => (v === null || v === undefined ? 'n/a' : num(v, 0))],
  ['commits', v => (v === null || v === undefined ? '–' : String(v))],
  ['rendered', v => (v === null || v === undefined ? '–' : String(v))],
  ['heapMB', v => (v === null || v === undefined ? '–' : num(v))],
  ['animationsVisible', v => (v === null || v === undefined ? '–' : String(v))],
  ['blurVisible', v => (v === null || v === undefined ? '–' : String(v))],
  ['scrollRange', v => (v === null || v === undefined ? '–' : `${v} px`)],
]

/** Median of one field over N reports (undefined-safe). */
function pick(runs, key) {
  const values = runs.map(r => r?.[key]).filter(v => v !== undefined)
  if (!values.length)
    return null
  return typeof values[0] === 'number' ? median(values) : values[Math.floor(values.length / 2)]
}

for (const engine of [...new Set(reports.flatMap(r => Object.keys(r.engines ?? {})))]) {
  const perReport = reports.map(r => r.engines?.[engine]).filter(Boolean)
  if (!perReport.length)
    continue
  const scenarioNames = [...new Set(perReport.flatMap(e => Object.keys(e)))].filter(n => n !== 'nav')
  print(`\n#### ${engine}${MERGE ? ` — ${reports.length} runs, median (min–max where it matters)` : ''}\n`)
  print(engine === 'chromium'
    ? `CPU throttled ${reports[0].throttle}x, 390x844 @3x (a mid phone).`
    : 'iPhone 14 descriptor, unthrottled (no CPU throttle in Playwright).')
  print()
  print(`| Scenario | ${SCENARIO_COLUMNS.map(([k]) => k).join(' | ')} |`)
  print(`|---|${SCENARIO_COLUMNS.map(() => '---').join('|')}|`)
  for (const name of scenarioNames) {
    const runs = perReport.map(e => e[name])
    const row = SCENARIO_COLUMNS.map(([key, fmt]) => {
      // Two reports and no --merge: the old before/after table, with arrows.
      if (!MERGE && runs.length === 2) {
        const [b, a] = runs
        if (b?.[key] === undefined && a?.[key] === undefined)
          return '–'
        return `${fmt(b?.[key])} → **${fmt(a?.[key])}**`
      }
      const v = pick(runs, key)
      if (!MERGE)
        return fmt(v)
      // The spread is the point of merging: a budget inside it would flake.
      const spread = runs.map(r => r?.[key]).filter(x => typeof x === 'number')
      const tail = spread.length > 1 && ['p95', 'loafWorstMs', 'over16'].includes(key)
        ? ` (${num(Math.min(...spread), 0)}–${num(Math.max(...spread), 0)})`
        : ''
      return `${fmt(v)}${tail}`
    })
    print(`| ${name} | ${row.join(' | ')} |`)
  }

  const navNames = [...new Set(perReport.flatMap(e => Object.keys(e.nav ?? {})))]
  if (navNames.length) {
    print('\n| Navigation (median of 3) | tap → first frame ms | tap → settled ms | frames > 20 ms | worst frame ms |')
    print('|---|---|---|---|---|')
    for (const k of navNames) {
      const runs = perReport.map(e => e.nav?.[k]).filter(Boolean)
      print(`| ${k}${runs.some(r => r.viewTransition) ? ' (VT)' : ''} | ${num(pick(runs, 'response'), 0)} | ${num(pick(runs, 'end'), 0)} | ${num(pick(runs, 'dropped'), 0)} | ${num(pick(runs, 'maxFrame'), 0)} |`)
    }
  }
}

/** Startup graph and the chunks that dominate it, read from a built index.html. */
if (DIST) {
  const htmlPath = path.join(DIST, 'index.html')
  if (!existsSync(htmlPath)) {
    console.error(`compare.mjs: no ${htmlPath} (build with PERF_BUILD=1 vite build --mode mock)`)
    process.exitCode = 1
  }
  else {
    const html = readFileSync(htmlPath, 'utf8')
    // Only what the browser fetches before the app runs: <script src> and modulepreload.
    const tags = [...html.matchAll(/<(script|link)\b[^>]*>/g)].map(m => m[0])
    const refs = []
    for (const tag of tags) {
      if (!/modulepreload/.test(tag) && !/^<script/.test(tag))
        continue
      const m = /(?:src|href)="\/?([^"]+\.js)"/.exec(tag)
      if (m && !refs.includes(m[1]))
        refs.push(m[1])
    }
    const rows = refs.map((ref) => {
      const file = path.join(DIST, ref)
      if (!existsSync(file))
        return { name: path.basename(ref), raw: null, gz: null }
      const buf = readFileSync(file)
      return { name: path.basename(ref), raw: buf.length / 1024, gz: gzipSync(buf).length / 1024 }
    })
    const sum = key => rows.reduce((a, r) => a + (r[key] ?? 0), 0)
    print(`\n#### Startup graph — ${DIST}/index.html (script + modulepreload)\n`)
    print('| Chunk | raw KB | gzip KB |')
    print('|---|---|---|')
    for (const r of rows)
      print(`| ${r.name} | ${num(r.raw, 0)} | ${num(r.gz, 0)} |`)
    print(`| **startup total** | **${num(sum('raw'), 0)}** | **${num(sum('gz'), 0)}** |`)

    const dir = path.join(DIST, 'assets')
    if (existsSync(dir)) {
      const lazy = readdirSync(dir)
        .filter(f => f.endsWith('.js') && !rows.some(r => r.name === f))
        .map(f => ({ f, kb: statSync(path.join(dir, f)).size / 1024 }))
        .sort((a, b) => b.kb - a.kb).slice(0, 5)
      if (lazy.length) {
        print('\nLargest chunks the startup graph does not reference (lazy, fine to be big):\n')
        print('| Chunk | raw KB |')
        print('|---|---|')
        for (const l of lazy)
          print(`| ${l.f} | ${num(l.kb, 0)} |`)
      }
    }
  }
}

const text = `${lines.join('\n')}\n`
if (OUT) {
  writeFileSync(OUT, text)
  console.log(`wrote ${OUT}`)
}
else {
  console.log(text)
}
