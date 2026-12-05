/**
 * The sheet contract (GLASS-AND-LIFE §A "sheet header close", §H "floating sheet";
 * TGUI-FIRST "sheets = Modal"). Every sheet in the app is the shared FloatingSheet,
 * and each one must carry, on the live DOM:
 *
 * 1. a name for screen readers — `aria-labelledby` resolves to the header title
 *    (FloatingSheet `title`) or to a `SheetTitle` in the content;
 * 2. a 44 pt close control with an accessible label (`[data-testid=sheet-close]`);
 * 3. the sheet's own glass budget: the surface is SOLID and the only frosted thing
 *    inside it is the close circle (`.glass.glass--thin`). Glass never goes on a row;
 * 4. exactly one scrim, the sheet's own (`.ds-floating-scrim`) — no second overlay.
 *
 * This is the layer's regression net: the rules were previously only enforced by
 * screen-by-screen review (and `glass--thin` without `.glass` silently lost its
 * backdrop blur, so the close circle was flat).
 *
 * Not covered here on purpose: the Receive hub (`widgets/wallet-home/ui/hubs/
 * ReceiveHub.tsx`) opens an UNNAMED dialog today (its title is a plain TGUI `Title`,
 * not a `SheetTitle`); that is reported to its owner rather than pinned as expected.
 */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { enterPin, openScenario } from './helpers'

const SHEET = '.ds-floating-sheet'

interface SheetInfo {
  /** aria-labelledby → the text of the element it points at. */
  name: string
  ariaLabel: string | null
  close: { w: number, h: number, label: string | null } | null
  /** Computed backdrop-filter of the sheet surface itself. */
  surfaceFilter: string
  /** Every descendant with a backdrop blur, and whether it sits inside the close. */
  blurred: { tag: string, className: string, inClose: boolean }[]
  scrims: number
}

function readSheet(page: Page): Promise<SheetInfo | null> {
  return page.evaluate((sel) => {
    const sheets = [...document.querySelectorAll<HTMLElement>(sel)]
    const dialog = sheets[sheets.length - 1]
    if (!dialog)
      return null
    const filterOf = (el: Element) => {
      const s = getComputedStyle(el)
      return (s.backdropFilter || s.getPropertyValue('-webkit-backdrop-filter') || 'none').trim()
    }
    const labelIds = (dialog.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean)
    const name = labelIds
      .map((id) => {
        const el = dialog.querySelector(`#${CSS.escape(id)}`) ?? document.getElementById(id)
        return el?.textContent?.trim() ?? ''
      })
      .join(' ')
      .trim()
    const close = dialog.querySelector<HTMLElement>('[data-testid="sheet-close"]')
    const box = close?.getBoundingClientRect()
    return {
      name,
      ariaLabel: dialog.getAttribute('aria-label'),
      close: close && box ? { w: box.width, h: box.height, label: close.getAttribute('aria-label') } : null,
      surfaceFilter: filterOf(dialog),
      blurred: [...dialog.querySelectorAll<HTMLElement>('*')]
        .filter(el => filterOf(el) !== 'none')
        .map(el => ({ tag: el.tagName, className: String(el.className), inClose: !!el.closest('[data-testid="sheet-close"]') })),
      scrims: document.querySelectorAll('.ds-floating-scrim').length,
    }
  }, SHEET)
}

async function expectSheetContract(page: Page, expectedName: RegExp) {
  const sheet = page.locator(SHEET).last()
  await expect(sheet).toBeVisible()
  // The open animation (240 ms rise) has settled.
  await expect.poll(() => page.evaluate((sel) => {
    const el = document.querySelectorAll<HTMLElement>(sel)
    const last = el[el.length - 1]
    return last ? Math.round(new DOMMatrixReadOnly(getComputedStyle(last).transform).m42) : null
  }, SHEET)).toBe(0)

  const info = (await readSheet(page))!
  expect(info, 'the sheet is rendered by FloatingSheet').not.toBeNull()

  // 1. Named for screen readers.
  expect(info.name || info.ariaLabel || '').toMatch(expectedName)

  // 2. A 44 pt close with a label (44 pt is the TMA minimum target).
  expect(info.close, 'a [data-testid=sheet-close] control').not.toBeNull()
  expect(info.close!.w).toBeGreaterThanOrEqual(43.5)
  expect(info.close!.h).toBeGreaterThanOrEqual(43.5)
  expect(info.close!.label ?? '').toMatch(/close/i)

  // 3. Glass on the sheet surface only: the surface is solid, the close is frosted,
  //    and nothing inside a list row is.
  expect(info.surfaceFilter, 'the FloatingSheet surface is solid (Walt: sheet body is solid)').toBe('none')
  const rows = info.blurred.filter(b => !b.inClose)
  expect(rows, `glass on a sheet row: ${JSON.stringify(rows)}`).toEqual([])
  expect(info.blurred.length, 'the close circle is glass (glass + glass--thin)').toBeGreaterThan(0)

  // 4. One scrim, owned by the sheet.
  expect(info.scrims).toBe(1)
}

test.beforeEach(async ({ page }) => {
  await openScenario(page, 'funded', 'dark')
  await enterPin(page)
})

test('Send hub', async ({ page }) => {
  await page.getByRole('button', { name: 'Send', exact: true }).first().click()
  await expectSheetContract(page, /^Send$/)
})

test('Wallets sheet', async ({ page }) => {
  await page.getByTestId('wallet-label-picker').first().click()
  await expectSheetContract(page, /^Wallets$/)
  await page.getByTestId('sheet-close').click()
  await expect(page.locator(SHEET)).toHaveCount(0)
})

test('Appearance sheet (a list of rows)', async ({ page }) => {
  await page.locator('[data-tabbar]').getByText('More').click()
  await page.getByRole('button', { name: /^Appearance/ }).click()
  await expect(page.getByRole('dialog').locator('[data-appearance]')).toHaveCount(3)
  await expectSheetContract(page, /^Appearance$/)
})

test('Transaction details sheet (Activity)', async ({ page }) => {
  await page.goto('/activity')
  await page.getByTestId('activity-list').getByRole('button').first().click()
  await expectSheetContract(page, /Transaction details/)
})
