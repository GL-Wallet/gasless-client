/**
 * Home promo carousel (owner bug: "gets stuck when I scroll"). Native scroll-snap:
 * a vertical swipe that starts on it scrolls the page, a horizontal swipe moves one
 * slide and the dots follow, it always rests on a slide, and a vertical wheel over
 * it scrolls the page. Touch gestures go through CDP, so Chromium only.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

// Shorter than Home, so the page can scroll; motion on, so auto-advance is live.
test.use({ viewport: { width: 390, height: 600 }, hasTouch: true, contextOptions: { reducedMotion: 'no-preference' } })

async function openHome(page: Page) {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
  await expect(page.getByText('Recent activity')).toBeVisible()
  const track = page.getByTestId('promo-track')
  await expect(track).toBeVisible()
  expect(await track.locator('.hl-promo').count()).toBeGreaterThan(1)
  return track
}

/** scrollTop of the element that scrolls the page around the carousel. */
function pageScrollTop(page: Page) {
  return page.getByTestId('promo-track').evaluate((el) => {
    let p = el.parentElement
    while (p && !(p.scrollHeight > p.clientHeight && /(auto|scroll)/.test(getComputedStyle(p).overflowY)))
      p = p.parentElement
    return (p ?? document.scrollingElement!).scrollTop
  })
}

async function swipe(page: Page, x: number, y: number, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.synthesizeScrollGesture', { x, y, xDistance: dx, yDistance: dy, gestureSourceType: 'touch', speed: 1200, preventFling: true })
  await cdp.detach()
}

/** Rests exactly on a slide (never between two). */
async function restIndex(track: ReturnType<Page['getByTestId']>) {
  await expect.poll(() => track.evaluate(el => el.scrollLeft % (el.clientWidth + 8)), { timeout: 3000 }).toBeLessThan(1.5)
  return track.evaluate(el => Math.round(el.scrollLeft / (el.clientWidth + 8)))
}

test.describe('promo carousel', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'CDP touch gestures')

  test('a vertical swipe on the carousel scrolls the page; a horizontal one changes the slide', async ({ page }) => {
    const track = await openHome(page)
    const box = (await track.boundingBox())!
    const before = await pageScrollTop(page)
    await swipe(page, box.x + box.width / 2, box.y + box.height / 2, 0, -200)
    await expect.poll(() => pageScrollTop(page)).toBeGreaterThan(before + 50)
    expect(await restIndex(track)).toBe(0)

    const box2 = (await track.boundingBox())!
    await swipe(page, box2.x + box2.width - 30, box2.y + box2.height / 2, -260, 0)
    expect(await restIndex(track)).toBe(1)
    await expect(page.getByTestId('promo-dots')).toHaveAttribute('data-active', '1')

    await swipe(page, box2.x + 30, box2.y + box2.height / 2, 260, 0)
    expect(await restIndex(track)).toBe(0)
    await expect(page.getByTestId('promo-dots')).toHaveAttribute('data-active', '0')
  })

  test('desktop wheel: vertical scrolls the page, horizontal changes the slide', async ({ page }) => {
    const track = await openHome(page)
    const box = (await track.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const before = await pageScrollTop(page)
    await page.mouse.wheel(0, 200)
    await expect.poll(() => pageScrollTop(page)).toBeGreaterThan(before + 50)
    const box2 = (await track.boundingBox())!
    await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2)
    await page.mouse.wheel(300, 0)
    expect(await restIndex(track)).toBe(1)
    await expect(page.getByTestId('promo-dots')).toHaveAttribute('data-active', '1')
  })
})
