# 017: Preview the UI without a backend or Telegram (mock mode, branch hub, UI score)
Status: in review (branch dx/preview, from feat/tgui e78964f)
Backlog: DX (follows [001](001-browser-dev-mode.md), [006](006-real-telegram-dev.md))

## Problem
To see a screen, the owner and agents needed a dev bot token, a local backend and often Telegram.
Browser previews showed white pages in Firefox. Causes found:
1. Two Vite servers in one worktree shared `node_modules/.vite` and re-optimised each other's deps
   ("Loading failed for the module … `.vite/deps/@telegram-apps_analytics.js?v=…`").
2. Firefox tracking protection and ad blockers block dev URLs containing `analytics`/`posthog`.
   Both `@telegram-apps/analytics` (imported statically by `App.tsx`) and our own
   `src/shared/lib/analytics/index.ts` (imported statically by `main.tsx`) match. A blocked module
   stops the whole module graph: blank page, no error on screen.
3. Without a backend, `/api` answered 502, so most screens showed errors.
4. Self-signed basicSsl certificate: a warning per origin (per port) in Firefox.

## Change
### Mock mode: `npm run dev:mock`
- `vite --mode mock`, plain http on `localhost:5180` (`DEV_PORT` to change, `DEV_HTTPS=1` for TLS).
  `.env.mock` (committed, no secrets) empties the API base URL and all analytics/TronGrid keys.
- `src/dev/mock/`: MSW request handlers run inside the page through `@mswjs/interceptors`
  (fetch + XHR). No service worker: works on http, with any certificate, in private windows,
  in Chromium and Firefox. (`msw/native` would be the same, but its package exports refuse the
  browser condition; `msw/browser` needs a service worker and a trusted origin.)
- Handlers: the backend on any origin (`*/api/...`: user, transfer info/transfer/status,
  exchange, fees, config, energy, referral, bot, notifications, batch; error envelope of
  gasless-server spec 009 §3) and the TronGrid node (`/v1/accounts…`, `triggerconstantcontract`,
  `triggersmartcontract`, `getblock`, `getaccountresource`, `broadcasttransaction`,
  `gettransactioninfobyid`, ...). TronWeb 6 builds transactions locally and checks node answers
  (`txCheckWithArgs`), so the mock builds them the same way. An unknown `/api` or node path
  answers 404 with a console warning naming the file to edit. **Any other origin is refused**:
  mock mode never reaches a network.
- Scenarios (`?scenario=`): `funded` (default), `new-user` (onboarding), `empty`, `low-trx`,
  `errors-network` (API and chain down), `outcome-unknown` (`POST /transfer` and `/exchange`
  answer 409 `OUTCOME_UNKNOWN`, chain status stays pending). Seeded wallets use the public BIP-39
  test phrase and PIN `111111`. Each scenario has its own CloudStorage
  (`localStorage` prefix `tma-mock-cloud:mock:<scenario>:`); `?reset=1` wipes it.
- Dev options in `src/dev/telegram-env.ts` (all dev modes): `?theme=`, `?platform=`, `?lang=`,
  `?vp=` (phone frame: a transformed `<body>` contains fixed elements), `?panel=0`, `?latency=fixed`. Kept in
  sessionStorage because in-app navigation drops the query string.
- Dev panel (`src/dev/mock/panel.ts`, lazy): plain DOM in a shadow root, outside `<body>`.
- The fake MainButton exposes `data-active` and `aria-disabled`.
- `main.tsx` renders after `startMockApi()` resolves, so the first request is already mocked.

### Prod safety
- The only entry is `import.meta.env.DEV && import.meta.env.MODE === 'mock' ? import('@/dev/mock') : …`
  in `main.tsx`: both are build-time constants, so production builds drop it.
- `noMockInBuild` (`vite/dev-preview.ts`) fails `vite build` if any module from `src/dev/mock/`,
  `msw` or `@mswjs/*` reaches a chunk, or a `mockServiceWorker` file is emitted. Verified both ways:
  a clean build passes; a build with a static import of the mock fails.
- No MSW worker file in `public/`; msw is a devDependency. Mock mode needs no bot token and injects
  no signed initData. It listens on localhost only, like browser mode.

### White page fixes
- `cacheDir: node_modules/.vite-<port>` whenever `DEV_PORT` is set (and in mock mode): parallel
  servers never share a deps cache. Without `DEV_PORT` the default stays `node_modules/.vite`.
- HTTPS modes use a trusted mkcert certificate when `.dev-certs/{cert,key}.pem` exists in this
  worktree or the main one (or `DEV_TLS_CERT`/`DEV_TLS_KEY`), else basicSsl as before.
- Dev error overlay (`devErrorOverlay`): an inline classic script injected before the app
  module, so it still runs when the module graph fails. It explains a blocked/failed module
  (tracking protection, shared cache, restart), a start-up error, or nothing rendered after 10 s.
- The app-side fix for (2) is to load analytics lazily (feat/tgui does it for
  `@telegram-apps/analytics`; `src/shared/lib/analytics` in `main.tsx` needs the same). The smoke
  test `blocked analytics URLs` checks it: it expects the app to start once those imports are
  lazy, and until then that the overlay explains the failure.
- Mock mode skips the cache-buster plugin (it rewrote `public/RELEASE` on every start) and
  answers `/RELEASE` with 404 (no reload-on-first-visit).

### Branch hub: `npm run preview:branches`
Starts `vite --mode mock` in each worktree (args, or `ui-*`/`feat-*` worktrees under
`gaslesswallet-wt`) on ports from 5301, each with its own deps cache. Index at
`http://localhost:5300` (`--port=`): branch, last commit, live up/down, scenario links, phone frame,
logs. Worktrees without `src/dev/mock` or without `node_modules` are listed with the fix
(`--install` runs `npm ci`). Ctrl+C kills each server's process group. Writes nothing to worktrees.

### Quality of life
- `npm run doctor` (`--fix`): Node, install, Playwright browsers, certificates (expiry, Firefox
  trust), env files, `DEV_BOT_TOKEN` presence and shape (never printed), ports in use with the
  owning worktree, stale deps caches, and the white-page checklist.
- `docs/dev-setup.md` starts with "Preview the UI in 1 minute".
- `.claude/skills/gasless-dev/SKILL.md`: how agents run mock mode, take screenshots, pick ports
  and caches, and run the UI score loop.

### Tests: `npm run test:e2e`
Playwright, Chromium and Firefox, light and dark, reduced motion, own server on `E2E_PORT` (5190):
onboarding create (PIN, seed reveal, seed check) → home funded → send form → result
outcome-unknown; a funded send that confirms on the mock chain; the blocked-analytics check.

### UI score: `npm run ui:score`
Rubric `docs/design/UI-SCORE.md`. `e2e/ui-score/screens.ts` registers screens and states (other
branches append entries). `capture.spec.ts` captures each in light/dark × iOS/Android × 390×844 /
360×740 (Chromium, DPR 2) and measures the automatic deductions: horizontal overflow and clipped
text, tap targets under 44/40 px, text contrast (axe-core `color-contrast`), console errors,
white screen / failed flow, CLS over 0.1 in the 1.5 s after the screen opened. `scripts/ui-score.mjs`
writes `test-results/ui-score/<time>/manifest.json` (schema `gasless-ui-score-manifest/1`).
Judging is done by two agents (skill, "UI score"); no API keys in the repo. Score history:
`docs/design/scores/<screen>.json` (`docs/design/scores/README.md`).

## Merge notes
- `vite.config.ts` changes are additive: imports from `vite/dev-preview.ts`, `isMock`/`port`/`tls`,
  `cacheDir`, `optimizeDeps` (mock only), three plugins, mock in `host`/access guard/proxy, and the
  cache-buster skipped in mock mode.
- `src/dev/telegram-env.ts`: `STORAGE_PREFIX` now depends on the mode; dev options added.
- `src/app/main.tsx`: the final `render` waits for `mockReady`.
- New devDependencies: `msw`, `@mswjs/interceptors`, `@playwright/test`, `@axe-core/playwright`.

## Not done / follow-ups
- Lazy-load `src/shared/lib/analytics` in `main.tsx` (app code, owned by feat/tgui).
- Observed: a MainButton press shortly after the confirm sheet opens ("Sign", already active) is
  sometimes ignored; a second press works. Likely the handler is re-bound after the label changes.
  Tests press again until the next step appears; worth checking on a device.
- PIN pad keys are `div`s without a role or label (a11y; ui:score cannot see them as targets).
