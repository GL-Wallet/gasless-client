/**
 * Probe: create the deterministic dev wallet in the browser, unlock it, and read what Home shows.
 * Proves the whole loop: funded balance + history from the local chain, no Telegram, no mock API.
 *
 *   node apps/miniapp/scripts/probe-local.mjs --ui
 */
import { chromium } from '@playwright/test';

const PIN = '111111';
const browser = await chromium.launch();
const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

await page.goto('https://localhost:5173/', { waitUntil: 'networkidle' });

const created = await page.evaluate(async (pin) => {
  const store = await import('/src/entities/wallet/index.ts');
  const tron = await import('/src/kernel/tron/index.ts');
  const wallet = tron.tronService.restoreWallet('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about');
  const encryptedMnemonic = store.encryptVerified(wallet.mnemonic.phrase, pin);
  await store.useWalletStore.getState().addNewWallet({
    address: wallet.address,
    publicKey: wallet.publicKey,
    path: wallet.path,
    encryptedMnemonic
  });
  return { address: wallet.address, hasPasscode: !!store.useWalletStore.getState().addresses.length };
}, PIN);
console.log('wallet created:', JSON.stringify(created));

await page.reload({ waitUntil: 'networkidle' });
for (const digit of PIN) await page.getByRole('button', { name: digit, exact: true }).first().click();
await page.waitForTimeout(4000);

const text = await page.evaluate(() => document.body.innerText);
console.log('--- Home text ---\n' + text.replace(/\n{2,}/g, '\n').slice(0, 600));
console.log('shows USDT:', /USDT/.test(text), '| shows TRX:', /TRX/.test(text));
console.log('page errors:', errors.length ? errors.slice(0, 3) : 'none');
await page.screenshot({ path: '/tmp/dev-local-home.png' });
await browser.close();
