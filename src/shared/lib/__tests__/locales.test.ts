import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Every static key the code asks for exists in en, and en/ru/uk carry the same
 * keys (plural forms differ per language, so `_one/_few/_many/_other` collapse).
 */
const ROOT = path.resolve(__dirname, '../../../..')
const LANGS = ['en', 'ru', 'uk'] as const
const PLURAL = /_(?:zero|one|two|few|many|other)$/

function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object')
      flatten(v as Record<string, unknown>, key, out)
    else
      out[key] = v
  }
  return out
}

function locale(lng: string): Set<string> {
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/locales', lng, 'translation.json'), 'utf8'))
  return new Set(Object.keys(flatten(json)).map(k => k.replace(PLURAL, '')))
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory())
      sourceFiles(p, out)
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name))
      out.push(p)
  }
  return out
}

/** Static keys: t('a.b'), i18n.t('a.b'), i18nKey="a.b". Dynamic template keys are listed by hand elsewhere. */
function usedKeys(source: string): string[] {
  const keys: string[] = []
  for (const re of [/\b(?:t|i18n\.t)\(\s*['"]([\w.-]+)['"]/g, /i18nKey=['"]([\w.-]+)['"]/g]) {
    for (const m of source.matchAll(re)) {
      if (m[1].includes('.'))
        keys.push(m[1])
    }
  }
  return keys
}

describe('locales', () => {
  const sets = Object.fromEntries(LANGS.map(l => [l, locale(l)])) as Record<typeof LANGS[number], Set<string>>

  it('finds static keys', () => {
    expect(usedKeys(`t('a.b'); i18n.t("c.d", {}); <Trans i18nKey="e.f" />; t(\`x.\${y}\`); t('plain')`)).toEqual(['a.b', 'c.d', 'e.f'])
  })

  it('has every key the code uses in en', () => {
    const missing = new Set<string>()
    for (const file of sourceFiles(path.join(ROOT, 'src'))) {
      for (const key of usedKeys(fs.readFileSync(file, 'utf8'))) {
        if (!sets.en.has(key))
          missing.add(`${key} (${path.relative(ROOT, file)})`)
      }
    }
    expect([...missing]).toEqual([])
  })

  for (const lng of ['ru', 'uk'] as const) {
    it(`${lng} has the same keys as en`, () => {
      expect([...sets.en].filter(k => !sets[lng].has(k)), `missing in ${lng}`).toEqual([])
      expect([...sets[lng]].filter(k => !sets.en.has(k)), `only in ${lng}`).toEqual([])
    })
  }
})
