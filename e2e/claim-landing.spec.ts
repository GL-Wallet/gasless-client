/**
 * The static check-link landing page (a second Vite entry, /claim.html#k=...):
 * the only page a friend without Gasless opens. It must show the "you got a
 * check" card for a real key, say the link is incomplete otherwise, never print
 * the key, and make no network requests at all (CSP connect-src 'none').
 */
import { expect, test } from '@playwright/test'

const KEY = 'ab'.repeat(32)

test('a check link: the claim card, and the key is never printed', async ({ page }) => {
  const external: string[] = []
  page.on('request', (r) => {
    const url = r.url()
    if (!url.startsWith('http://localhost:') && !url.startsWith('data:'))
      external.push(url)
  })
  await page.goto(`/claim.html#k=${KEY}`)
  await expect(page.getByRole('heading', { name: 'You got a Gasless check' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Copy check link/ })).toBeVisible()
  await expect(page.locator('#bad')).toBeHidden()
  // The key stays in the fragment: never rendered, never sent anywhere.
  expect(await page.content()).not.toContain(KEY)
  expect(external).toEqual([])
})

test('an incomplete check link says so instead of looking broken', async ({ page }) => {
  await page.goto('/claim.html#k=not-a-key')
  await expect(page.getByRole('heading', { name: 'This check link is incomplete' })).toBeVisible()
  await expect(page.locator('#ok')).toBeHidden()

  await page.goto('/claim.html')
  await expect(page.getByRole('heading', { name: 'This check link is incomplete' })).toBeVisible()
})
