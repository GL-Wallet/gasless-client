/**
 * State-space guard: the mock's scenario ids, error codes and dev options are
 * the app's edge cases. If one is never referenced by any spec, some behavior
 * has no e2e — this fails by name instead of letting coverage drift.
 *
 * Visual-only options (`panel`, `vp`, `latency`) belong to the screenshot and
 * perf harnesses, not to behavior tests, and are listed explicitly.
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

function specText(): string {
  return readdirSync('e2e', { recursive: true })
    .map(String)
    .filter(f => f.endsWith('.spec.ts'))
    .map(f => readFileSync(path.join('e2e', f), 'utf8'))
    .join('\n')
}

test('every mock scenario is exercised by some spec', async () => {
  const source = readFileSync(path.resolve('src/dev/mock/scenarios.ts'), 'utf8')
  const ids = [...source.matchAll(/\| '([a-z0-9-]+)'/g)].map(m => m[1])
  expect(ids.length).toBeGreaterThanOrEqual(7)
  const specs = specText()
  const missing = ids.filter(id => !specs.includes(`'${id}'`))
  expect(missing, 'mock scenarios with no e2e').toEqual([])
})

test('every backend error code is exercised by some spec', async () => {
  const source = readFileSync(path.resolve('src/dev/mock/errors.ts'), 'utf8')
  const codes = [...source.matchAll(/^ {2}([A-Z][A-Z0-9_]+): \{/gm)].map(m => m[1])
  expect(codes.length).toBeGreaterThanOrEqual(20)
  const specs = specText()
  const missing = codes.filter(code => !specs.includes(code))
  expect(missing, 'error codes with no e2e').toEqual([])
})

test('every dev option is exercised, or documented as visual-only', async () => {
  const source = readFileSync(path.resolve('src/dev/telegram-env.ts'), 'utf8')
  const union = /type OptionKey =([^\n]+)/.exec(source)?.[1] ?? ''
  const keys = [...union.matchAll(/'([a-z]+)'/g)].map(m => m[1])
  expect(keys.length).toBeGreaterThanOrEqual(10)

  // Screenshot / perf harnesses set these; no behavior depends on them.
  const visualOnly = new Set(['panel', 'vp', 'latency'])
  const specs = specText()
  const missing = keys.filter(k => !visualOnly.has(k) && !specs.includes(`${k}=`) && !specs.includes(`${k}:`))
  expect(missing, 'dev options with no e2e').toEqual([])
})
