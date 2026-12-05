import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { mayAnimate } from '../playback'

/**
 * The sticker rendering rules (spec design-system, change wire-telegram-stickers):
 * one per screen on the plain background, decorative only (`aria-hidden`), never on a
 * money-at-risk state, and the animation is fetched only when it may play. Source
 * scans, like shared/lib/__tests__/locales.test.ts: no DOM is needed, and a screen that
 * breaks a rule fails here instead of only in review.
 */
const ROOT = path.resolve(__dirname, '../../../../..')
const SRC = path.join(ROOT, 'src')

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__')
        sourceFiles(p, out)
    }
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(p)
    }
  }
  return out
}

function source(relative: string): string {
  return fs.readFileSync(path.join(ROOT, relative), 'utf8')
}

const SLOT = /<Sticker\b/g

function slots(file: string): number {
  return count(fs.readFileSync(file, 'utf8'))
}

/** Sticker slots in a source string. */
function count(code: string): number {
  return (code.match(SLOT) ?? []).length
}

/**
 * A screen shows at most one sticker at a time: the art matches the state it is in.
 * These files hold more than one slot because their states are mutually exclusive
 * (one renders at a time); the count is pinned so a new slot is a review, not a diff.
 */
const MULTI_SLOT: Record<string, { slots: number, why: string }> = {
  'src/shared/ui/result-hero.tsx': { slots: 4, why: 'one slot, switched by tone: pending/success/warning/danger' },
  'src/pages/(app)/HomePage.tsx': { slots: 2, why: 'pull to refresh: pulling and refreshing, one at a time' },
  'src/pages/(wallet)/receive/DepositStatus.tsx': { slots: 2, why: 'waiting row, then the received hero' },
}

/**
 * Money at risk: the money may be in flight or lost, so the screen keeps the plain
 * error treatment (spec 002) and shows no illustration (STICKERS.md, "moments that
 * must never show a sticker"). ErrorState and the screens that defer to it.
 */
const MONEY_AT_RISK = [
  'src/shared/ui/error-state.tsx',
  'src/features/wallet-actions/ui/WalletErrorState.tsx',
  'src/features/Batch/Batch.components/BatchStepError.tsx',
]

const ILLUSTRATION_IMPORT = /from '\.\.?\/[^']*illustrations'|from '@\/shared\/ui\/illustrations'/

describe('stickers', () => {
  it('finds the sticker slots', () => {
    expect(slots(path.join(ROOT, 'src/shared/ui/error-placeholder.tsx'))).toBe(1)
    expect(count(source('src/shared/ui/result-hero.tsx'))).toBe(4)
  })

  it('shows no sticker on a money-at-risk state', () => {
    const offenders = MONEY_AT_RISK.filter((file) => {
      const code = source(file)
      return code.includes('<Sticker') || ILLUSTRATION_IMPORT.test(code)
    })
    expect(offenders).toEqual([])
  })

  it('shows at most one sticker per screen', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(SRC)) {
      const found = slots(file)
      if (!found)
        continue
      const relative = path.relative(ROOT, file)
      const allowed = MULTI_SLOT[relative]?.slots ?? 1
      if (found > allowed)
        offenders.push(`${relative}: ${found} slots, ${allowed} allowed (${MULTI_SLOT[relative]?.why ?? 'one per screen'})`)
    }
    expect(offenders).toEqual([])
  })

  it('names a sticker file only in the illustration layer', () => {
    // Screens take their art from the layer (still frame first, aria-hidden, lazy), so
    // a raw animated .webp in a screen would skip all three rules.
    const LAYER = ['src/shared/ui/illustrations/', 'src/shared/ui/illustration/']
    const offenders = sourceFiles(SRC)
      .filter(file => /stickers\/tg\/|\.poster\.webp/.test(fs.readFileSync(file, 'utf8')))
      .map(file => path.relative(ROOT, file))
      .filter(relative => !LAYER.some(prefix => relative.startsWith(prefix)))
    expect(offenders).toEqual([])
  })

  it('marks the sticker decorative for assistive technology', () => {
    const player = source('src/shared/ui/illustrations/Sticker.tsx')
    // The meaning is in the screen's text: the box and both images are skipped.
    expect(player).toMatch(/aria-hidden/)
    expect(player.match(/<img[\s\S]*?alt=""/g) ?? []).toHaveLength((player.match(/<img/g) ?? []).length)
  })

  it('animates only on screen, visible and with motion allowed', () => {
    const gate = { inView: true, visible: true, reducedMotion: false, done: false }
    expect(mayAnimate(gate)).toBe(true)
    // Scrolled out of view before the animation was requested: it is never fetched.
    expect(mayAnimate({ ...gate, inView: false })).toBe(false)
    // The Mini App went to the background: playback stops, the still stays.
    expect(mayAnimate({ ...gate, visible: false })).toBe(false)
    // Reduced motion: the still frame only, no fetch.
    expect(mayAnimate({ ...gate, reducedMotion: true })).toBe(false)
    // A 'once' loop already played.
    expect(mayAnimate({ ...gate, done: true })).toBe(false)
  })

  it('reads the gate in the player instead of its own conditions', () => {
    const player = source('src/shared/ui/illustrations/Sticker.tsx')
    expect(player).toMatch(/mayAnimate\(\{/)
    expect(player).not.toMatch(/visibilityState === 'visible' && !prefersReducedMotion/)
  })
})
