# Miniapp e2e (mock mode)

Playwright suites that run the real app against the in-page mock API
(`npm run dev:mock`, spec 017): no backend, no Telegram, no network. Every test
starts from a seeded scenario, so a failure is the app's, not the environment's.

```bash
npm run test:e2e          # both configs: mock smoke/feature suite + own-wallet (needs dev:browser)
npm run test:e2e:mock     # mock suite only (Chromium); what CI runs
npx playwright test e2e/routes-smoke.spec.ts --project=chromium   # one file
E2E_PORT=5195 npx playwright test --project=chromium              # own port (another worktree may hold 5190)
```

Screenshots go to `test-results/screenshots` (`SCREENSHOT_DIR`).
`--trace=off` keeps runs fast on a busy machine.

## What is where

| File | Covers |
|---|---|
| `helpers.ts` | `openScenario` (seeded, unlocked-ready), `enterPin`, `gotoPath` (in-app navigation), `openTab`, `mainButton`/`clickMain`, `sheetPrimary`, `mockAddresses`, `awaitBalances` (store state, not pixels), `shot` |
| `routes-smoke.spec.ts` | **Every route** in `src/shared/constants/routes.ts` renders for a funded user (and raises no page error), plus a guard test that fails when a new route has no e2e reference |
| `coverage-guard.spec.ts` | **Every mock scenario**, **every backend error code** and **every dev option** (except the documented visual-only ones) is referenced by some spec, so the app's state space cannot drift uncovered |
| `smoke.spec.ts` | Onboarding create, funded send → outcome unknown, send → confirmed, blocked analytics URLs, social screens render |
| `setup.spec.ts` | Import with 12 words → passcode → checklist; passcode mismatch creates nothing; phrase check refuses a wrong word |
| `startup.spec.ts` | Damaged wallet data at boot: the "Could not start" screen, no Retry loop, the stored value untouched |
| `one-passcode.spec.ts` | One app passcode: add/import while unlocked, change passcode re-encrypts every wallet, legacy wallets |
| `sign-out.spec.ts` | Sign out (backup gate, archive) and restore |
| `biometry-unlock.spec.ts`, `unlock-desktop.spec.ts`, `desktop-*.spec.ts` | Biometric unlock, keyboard/desktop paths |
| `wallets.spec.ts` | Rename, add a wallet (unique address), switcher lists and remembers the active one, the Home label follows it, remove + Undo restores, private key reveal |
| `settings.spec.ts` | More tab values; language (persist), currency, appearance (persist), notifications, security, recovery phrase |
| `exchange.spec.ts` | Exchange money path (minimum, balance, rate sheet, review → sign → confirmed), one-way swap, unknown outcome, `EXCHANGE_PENDING` |
| `i18n-boot.spec.ts` | `?lang=ru` boots the whole app in Russian; the Languages page switches back and persists |
| `result-chain.spec.ts` | The chain's own verdicts: rejected transfer, never-confirming transfer, rejected exchange payout (`?txstatus=`) |
| `send-edge.spec.ts` | Recipient guards (own address, typo, short), over-balance fix, TRX activation fee + MAX keeps the fee |
| `batch.spec.ts` | Payroll money path: CSV upload, fix, review, sign, send, retry, export |
| `batch-payroll.spec.ts` | Client-only payroll: paste parser, saved lists (CloudStorage), repeat a batch, template, 100-recipient limit, by-hand self-address, list/detail filters + report, a refused send and its Try again |
| `receive-flow.spec.ts`, `receive-methods.spec.ts`, `receive-address.spec.ts` | Receive methods, deposit detection, request links, checkout states; the address page itself (Copy → clipboard + toast, QR toggle, Share address / Ask a friend handing the address to Telegram) |
| `activity.spec.ts`, `home-blocks.spec.ts`, `result-states.spec.ts`, `error-contract.spec.ts`, `resilience.spec.ts` | Activity paging/filters, Home cards, result states, the full backend error matrix, offline/API-down |
| `activity-search.spec.ts` | Activity search (an amount, a counterparty address, a query that matches nothing → "Show all"), the requests section stepping aside under a query, the segments narrowing the list while a query survives the switch, and the asset page's "See all" → `?token=` chip narrowing/widening |
| `send-amount-input.spec.ts` | The amount field's own guards: empty and zero keep Continue off (and pressing it does not advance), a seventh decimal and a tenth integer digit are refused instead of rounding the payment |
| `send-steps-back.spec.ts` | Back inside Send: the review sheet closes and lands on the amount step (nothing signed), and Back on the recipient step keeps the amount, token and recipient |
| `result-actions.spec.ts` | Result actions: Explorer points at this txid on Tronscan, Share hands the transaction (not the app) to Telegram, a confirmed transfer offers the receipt, and an unknown outcome's "Check history" lands on the token's history |
| `settings-language.spec.ts` | A language switch re-renders the screens already built (More rows, tab bar, Activity copy) and switching back restores English |
| `delight.spec.ts`, `add-to-home.spec.ts`, `promo-carousel.spec.ts`, `tab-highlight.spec.ts` | Smart paste, amount chips, pull-to-refresh, home screen, promos, tab highlighting |
| `social.spec.ts` | @username lookup in Send, find-me setting |
| `rewards.spec.ts`, `sheet-drag.spec.ts`, `keypad-dock.spec.ts`, `desktop-focus.spec.ts` | Rewards, sheets, keypad docking, focus |
| `keep/*` | Kept behaviours (back button, motion, stability, UX invariants) |
| `e2e-perf/` | Performance budgets (own config: `npm run test:perf`) |

`own-wallet*.spec.ts` and `ui-score/**` are excluded from the mock config; they
run from `playwright.own-wallet.config.ts` / the UI-score harness.

## Conventions

- **Never `page.goto` inside a flow.** It reloads and re-locks the app: use
  `gotoPath` (wouter pushState) once unlocked.
- **Wait for what the screen needs**, not for time: balances (`1 250.75 USDT`),
  the fee, the rate. A `Max` tapped before balances load does nothing.
- **A sheet hides the tab bar** (`useBottomButtonsVisible`): press `Escape`
  (or close it) before clicking a tab.
- **Use the page's own words** (roles + visible text) where possible; `data-testid`
  exists for repeated rows (`batch-row`, `wallet-row`).
- **The dev Telegram mock answers dialogs with `window.confirm`** (write access).
  For tests that must cross that prompt, stub it in an init script:
  `await page.addInitScript(() => { window.confirm = () => true })`.
- Mock knobs per page load: `?scenario=`, `?theme=`, `?platform=`, `?lang=`,
  `?fail=<ERROR_CODE>`, `?relay=SUCCESS|FAILED|NOT_SENT|PENDING>`,
  `?txstatus=failed|pending`, `?reward=<trx>`, `?latency=fixed|slow`.
  Addresses and helpers are on `window.__GASLESS_MOCK__`.

## Adding a screen

1. Add its path to `ROUTES` and the route to `src/app/_routes`.
2. Visit it in `routes-smoke.spec.ts` with the marker a user sees (a heading).
   The guard test fails until a spec references the new path.
3. Add a feature spec only for behaviour that needs it (money, state, edge cases).
