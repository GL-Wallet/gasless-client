#!/usr/bin/env node
/**
 * `npm run ui:score` (spec 017): capture every registered screen × variant in mock mode,
 * run the automatic deductions of docs/design/system/UI-SCORE.md, and write a manifest for the
 * two judge agents. Judging itself is done by agents (see .claude/skills/gasless-dev).
 *
 *   npm run ui:score                         all screens, 8 variants each
 *   npm run ui:score -- --quick              light/dark × iOS × 390 only
 *   npm run ui:score -- --screens=home,send  by id or screen name
 *   npm run ui:score -- --out=/tmp/x         output folder (default test-results/ui-score/<time>)
 *
 * Env: UI_SCORE_PORT (5191), UI_SCORE_WORKERS (3), UI_SCORE_DPR (2).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
// Documentation lives at the repo root (docs/ + openspec/), never inside an app.
const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=')
  return [k, v ?? '1']
}))
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const out = path.resolve(args.out ?? path.join(root, 'test-results', 'ui-score', stamp))
mkdirSync(out, { recursive: true })

const git = cmd => spawnSync('git', cmd, { cwd: root, encoding: 'utf8' }).stdout.trim()
const env = {
  ...process.env,
  UI_SCORE_OUT: out,
  UI_SCORE_SCREENS: args.screens ?? process.env.UI_SCORE_SCREENS ?? '',
  UI_SCORE_VARIANTS: args.quick ? 'quick' : (process.env.UI_SCORE_VARIANTS ?? 'all'),
}
console.log(`[ui:score] capturing into ${out}`)
const run = spawnSync('npx', ['playwright', 'test', '-c', 'e2e/ui-score/playwright.config.ts'], { cwd: root, env, stdio: 'inherit' })

const screens = []
for (const id of existsSync(out) ? readdirSync(out).sort() : []) {
  const dir = path.join(out, id)
  const files = existsSync(dir) && !id.endsWith('.json') ? readdirSync(dir).filter(f => f.endsWith('.json')).sort() : []
  if (!files.length)
    continue
  const variants = files.map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8')))
  const first = variants[0]
  screens.push({
    id,
    screen: first.screen,
    state: first.state,
    scenario: first.scenario,
    lang: first.lang,
    references: first.references,
    variants: variants.map(v => ({ variant: v.variant.id, ...v.variant, png: v.png, url: v.url, deductions: v.deductions, autoPoints: v.autoPoints, failed: v.failed, measured: v.measured })),
  })
}

const manifest = {
  schema: 'gasless-ui-score-manifest/1',
  createdAt: new Date().toISOString(),
  git: { branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), commit: git(['rev-parse', '--short', 'HEAD']), dirty: !!git(['status', '--porcelain']) },
  rubric: path.join(repoRoot, 'docs/design/system/UI-SCORE.md'),
  references: path.join(repoRoot, 'docs/design/references'),
  judgeOutputSchema: 'see .claude/skills/gasless-dev/SKILL.md, section "UI score"',
  automaticRules: {
    'white-screen-or-crash': -20,
    'overflow-or-clipped-text': -10,
    'tap-target-under-40': -10,
    'tap-target-under-44': -5,
    'text-contrast-under-4.5': -10,
    'console-error': -15,
    'layout-shift-over-0.1': -5,
  },
  playwrightExitCode: run.status,
  screens,
}
const manifestPath = path.join(out, 'manifest.json')
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

const rows = screens.flatMap(s => s.variants.map(v => [s.id, v.variant, v.failed ? 'FAIL' : String(v.autoPoints), v.deductions.map(d => d.rule).join(', ')]))
console.log('\nscreen                 variant              auto  deductions')
for (const [id, variant, points, rules] of rows)
  console.log(`${id.padEnd(22)} ${variant.padEnd(20)} ${points.padStart(4)}  ${rules}`)
console.log(`\n[ui:score] ${rows.length} captures. Manifest: ${manifestPath}`)
console.log('[ui:score] Next: two independent judge agents score it (gasless-dev skill, "UI score").')
process.exit(run.status || !screens.length ? 1 : 0)
