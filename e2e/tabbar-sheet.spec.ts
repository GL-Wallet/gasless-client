/**
 * Owner bug (2026-12-05, forensic #3): the floating tab bar painted over a sheet's
 * scrim for the first frames of the opening animation. It was `z-40` while the
 * scrim and the sheet are z 3 (glass.css), and its hide was a binary visibility flip
 * in a layout effect, so a compositor frame that landed before the flip showed the
 * bar on top of the modal layer.
 *
 * The bar now sits BELOW the scrim in z-order (z 2), fades/slides aside with the
 * sheet, goes inert + aria-hidden in the same commit, and comes back only after the
 * close spring (`html[data-sheet]` is removed after CLOSE_MS).
 *
 * The checks here are deterministic DOM assertions, not screenshot diffs: on every
 * frame from the moment the sheet lifecycle starts, `document.elementFromPoint` at
 * the bar's own centre must not resolve inside the bar, and the bar must be inert.
 * Both cases from the video are covered: the Tx-details sheet (Home/Activity) and
 * the Send tray's own enter animation.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

// The fade/spring only exists with motion on (the suite default is `reduce`).
test.use({
  contextOptions: { reducedMotion: 'no-preference' },
  viewport: { width: 390, height: 844 },
})

const BAR = '[data-tabbar]'

interface Sample {
  /** ms since the sheet lifecycle started. */
  t: number
  /** html[data-sheet] */
  sheet: string | null
  barZ: number | null
  barOpacity: number
  barVisibility: string
  barInert: boolean
  barAriaHidden: string | null
  /** What sits under the bar's centre: "tabbar", "scrim", "sheet" or a tag name. */
  atBarCenter: string | null
  /** --ds-tabbar-space must not jump while the bar is away. */
  space: string
}

declare global {
  interface Window {
    __barSnap: () => Sample
    __barArm: () => void
    __barFrames: Sample[]
  }
}

/**
 * One page-side sampler for every evaluate below (closures do not cross the
 * boundary). `__barArm()` starts recording on the frame the sheet lifecycle opens.
 */
async function installSampler(page: Page) {
  await page.evaluate((barSel: string) => {
    const bar = document.querySelector<HTMLElement>(barSel)!
    // A point inside the bar (its own centre), captured while it is home.
    const box = bar.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    window.__barSnap = (): Sample => {
      const el = document.querySelector<HTMLElement>(barSel)!
      const style = getComputedStyle(el)
      const hit = document.elementFromPoint(x, y)
      return {
        t: 0,
        sheet: document.documentElement.dataset.sheet ?? null,
        barZ: style.zIndex === 'auto' ? null : Number(style.zIndex),
        barOpacity: Number(style.opacity),
        barVisibility: style.visibility,
        barInert: (el as HTMLElement & { inert?: boolean }).inert === true || el.hasAttribute('inert'),
        barAriaHidden: el.getAttribute('aria-hidden'),
        atBarCenter: hit?.closest(barSel)
          ? 'tabbar'
          : hit?.closest('.ds-floating-scrim')
            ? 'scrim'
            : hit?.closest('.ds-floating-sheet')
              ? 'sheet'
              : hit?.tagName ?? null,
        space: getComputedStyle(document.documentElement).getPropertyValue('--ds-tabbar-space').trim(),
      }
    }
    window.__barFrames = []
    window.__barArm = () => {
      window.__barFrames = []
      const mo = new MutationObserver(() => {
        if (document.documentElement.dataset.sheet !== 'open')
          return
        mo.disconnect()
        const t0 = performance.now()
        const tick = () => {
          window.__barFrames.push({ ...window.__barSnap(), t: Math.round(performance.now() - t0) })
          // 700 ms covers the enter spring and the settle (vaul: 0.5 s spring).
          if (performance.now() - t0 < 700)
            requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-sheet'] })
    }
  }, BAR)
}

const snap = (page: Page): Promise<Sample> => page.evaluate(() => window.__barSnap())

/** Frames from the first painted frame of the sheet's enter animation. */
async function openAndRecordFrames(page: Page, open: () => Promise<void>): Promise<Sample[]> {
  await page.evaluate(() => window.__barArm())
  await open()
  await expect.poll(() => page.evaluate(() => window.__barFrames.length), { timeout: 5000 }).toBeGreaterThan(12)
  return page.evaluate(() => window.__barFrames)
}

/** Away = not painted over the modal layer, not tappable, not in the a11y tree. */
function expectAway(s: Sample) {
  if (s.barZ !== null)
    expect(s.barZ, `z-order at ${s.t}ms`).toBeLessThan(3)
  expect(s.atBarCenter, `hit-test at ${s.t}ms`).not.toBe('tabbar')
  expect(s.barInert, `inert at ${s.t}ms`).toBe(true)
  expect(s.barAriaHidden, `aria-hidden at ${s.t}ms`).toBe('true')
  // The reservation never jumps while the bar is away.
  expect(s.space, `--ds-tabbar-space at ${s.t}ms`).toBe('60px')
}

/** After the close spring: the bar is home, hittable and back in the a11y tree. */
async function expectReturned(page: Page, box: { x: number, y: number }) {
  const bar = page.locator(BAR)
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sheet ?? null), { timeout: 5000 }).toBe(null)
  await expect.poll(() => page.evaluate(() => Number(getComputedStyle(document.querySelector('[data-tabbar]')!).opacity)), { timeout: 5000 }).toBe(1)
  await expect(page.locator('.ds-floating-scrim')).toHaveCount(0)
  await expect(bar).not.toHaveAttribute('aria-hidden', 'true')
  const home = await snap(page)
  expect(home.barInert).toBe(false)
  expect(home.barVisibility).toBe('visible')
  expect(home.atBarCenter).toBe('tabbar')
  const returned = (await bar.boundingBox())!
  expect(returned.x).toBeCloseTo(box.x, 0)
  expect(returned.y).toBeCloseTo(box.y, 0)
}

test.beforeEach(async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.locator(BAR)).toBeVisible()
})

test('the tab bar steps under the Tx details sheet while it opens, and returns after it closes', async ({ page }) => {
  // The seeded history lives on Activity (Home's teaser needs a populated recent
  // block, which a mock scenario may not have). The chrome under test is the same.
  // Navigate BEFORE installing the sampler: a navigation wipes page state.
  await page.goto('/activity')
  const row = page.locator('[data-testid="activity-list"] button').first()
  await row.waitFor({ state: 'visible' })

  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.sheet ?? null)).toBe(null)
  await installSampler(page)
  const home = await snap(page)
  expect(home.atBarCenter).toBe('tabbar')
  expect(home.barInert).toBe(false)
  const box = (await page.locator(BAR).boundingBox())!

  const frames = await openAndRecordFrames(page, async () => {
    await row.click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  // Every frame from the first painted one: the bar is already aside. The video's
  // two bad frames are exactly this window.
  const opening = frames.filter(f => f.sheet === 'open')
  expect(opening.length).toBeGreaterThan(10)
  for (const f of opening)
    expectAway(f)
  // One coordinated fade (intermediate opacities), then fully gone while the scrim settles.
  expect(opening.some(f => f.barOpacity > 0 && f.barOpacity < 1)).toBe(true)
  expect(opening.some(f => f.barOpacity === 0 && f.barVisibility === 'hidden')).toBe(true)

  // While it stays open: still away.
  expectAway(await snap(page))

  // Closed: back home only after the close spring, then hittable again.
  await page.locator('[data-testid=sheet-close]').click()
  await expectReturned(page, box)
})

test('the same holds during the Send tray enter animation (0.2-0.6 s in the owner video)', async ({ page }) => {
  await installSampler(page)
  const home = await snap(page)
  expect(home.atBarCenter).toBe('tabbar')
  const box = (await page.locator(BAR).boundingBox())!

  const frames = await openAndRecordFrames(page, async () => {
    await page.getByRole('button', { name: 'Send', exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  const opening = frames.filter(f => f.sheet === 'open')
  expect(opening.length).toBeGreaterThan(10)
  for (const f of opening)
    expectAway(f)
  // The video's window specifically: the tray's first 600 ms.
  const video = opening.filter(f => f.t <= 600)
  expect(video.length).toBeGreaterThan(5)
  for (const f of video)
    expectAway(f)

  await page.locator('[data-testid=sheet-close]').click()
  await expectReturned(page, box)
})
