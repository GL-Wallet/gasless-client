/**
 * Probe: does the running dev app actually resolve to the local chain and reach the API?
 * Loads the Vite app (https, self-signed) and evaluates the app's own modules in the page.
 *
 *   node apps/miniapp/scripts/probe-local.mjs
 */
import { chromium } from '@playwright/test';

const browser = await chromium.launch();
const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text().slice(0, 140)}`);
});

await page.goto('https://localhost:5173/', { waitUntil: 'networkidle' });

const config = await page.evaluate(async () => {
  const mod = await import('/src/kernel/tron/config.ts');
  return {
    network: mod.TRON_NETWORK,
    node: mod.FULL_NODE,
    usdt: mod.USDT_CONTRACT_ADDRESS,
    v1: mod.TRONGRID_V1_URL
  };
});
console.log('chain config:', JSON.stringify(config));

const balances = await page.evaluate(async () => {
  const { tronService } = await import('/src/kernel/tron/index.ts');
  const wallet = (await import('/src/entities/wallet/index.ts'));
  return { address: wallet.useWalletStore.getState().addresses, tronServiceKeys: Object.keys(tronService).slice(0, 6) };
});
console.log('wallet store:', JSON.stringify(balances).slice(0, 300));

// The dev-signed initData must be accepted: ask the API through the Vite proxy.
const me = await page.evaluate(async () => {
  const initData = window.__GASLESS_DEV_INIT_DATA__;
  const res = await fetch('/api/user', { headers: { authorization: `tma ${initData}`, 'content-type': 'application/json' } });
  return { status: res.status, body: (await res.text()).slice(0, 120) };
});
console.log('proxy /api/user:', JSON.stringify(me));

console.log('page errors:', errors.length ? errors.slice(0, 4) : 'none');
await browser.close();
