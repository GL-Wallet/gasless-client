# Local development

## Preview the UI in 1 minute

No backend, no Telegram, no bot token, no certificate:

```bash
npm ci
npm run dev:mock            # http://localhost:5180  (DEV_PORT=<port> for another port)
```

Open http://localhost:5180 in any browser. PIN for seeded wallets: **111111**.
The orange **DEV** pill (top left) switches scenario, theme, platform (iOS/Android/Desktop),
language and a phone-sized viewport. The same works from the URL:

| URL parameter | Values |
|---|---|
| `scenario` | `funded` (default), `new-user`, `empty`, `low-trx`, `errors-network`, `outcome-unknown` |
| `theme` | `light`, `dark` (empty = OS) |
| `platform` | `ios`, `android`, `tdesktop` (iOS/Android show the PIN number pad) |
| `lang` | `en`, `ru`, `uk` |
| `vp` | `390x844`, `360x780`, `412x915`, `320x568` (phone frame) |
| `panel=0` | hide the DEV pill (screenshots) |
| `reset=1` | wipe this scenario's wallet and settings |

Every branch at once: `npm run preview:branches` starts a mock server for each `ui-*` / `feat-*`
worktree in the `gaslesswallet-wt/` folder and serves one page with links and status at
http://localhost:5300 (use `localhost`, not `127.0.0.1`). Pass worktrees or branch names to choose
(`npm run preview:branches -- ui/send ui/social`); `--install` runs `npm ci` where `node_modules`
is missing. Ctrl+C stops all; a hub killed hard cleans up its old servers on the next start.
A branch is started only once it contains this mock mode (merge `dx/preview` into it); until
then the page lists it with that hint.

**White page?** Run `npm run doctor`. The dev overlay names the cause. Usual ones:
- An ad or tracker blocker (uBlock Origin, AdGuard, Firefox strict tracking protection) blocks
  dev files whose URL contains `analytics` or `posthog`: allow localhost in the blocker, or turn
  protection off for the site (shield icon in Firefox's address bar).
- Two dev servers in one worktree shared `node_modules/.vite`: give each its own `DEV_PORT`
  (each port gets `node_modules/.vite-<port>`); `npm run doctor -- --fix` clears idle caches.

Tests and screenshots (once: `npx playwright install chromium firefox`):
`npm run test:e2e` (Playwright smoke, Chromium + Firefox, light + dark; set `E2E_REUSE=1` to reuse
a mock server already on `E2E_PORT`),
`npm run ui:score` (all screens × variants with automatic UI checks, `docs/design/UI-SCORE.md`).
How mock mode works: `docs/specs/017-dx-preview.md`.

Four ways to run the Mini App, from fastest to most realistic.

| Mode | Command | Runs in | Backend | Use for |
|---|---|---|---|---|
| Mock | `npm run dev:mock` | any browser, plain http | in-page mock API (MSW), scenarios | UI work, reviews, screenshots, tests |
| Browser | `npm run dev:browser` | Chrome/Safari on your machine | local backend via Vite proxy | UI/UX work, most bug fixes |
| Real Telegram | `npm run dev:tg` | real Telegram on phone/desktop, via your dev bot | local backend via Vite proxy | native features (haptics, back button, biometry, QR, safe areas), mobile webview bugs |
| Telegram (classic) | `npm run dev` | Telegram, HTTPS on your LAN | whatever `.env` points to | legacy flow, kept unchanged |

## 1. Browser mode

Outside Telegram the app normally crashes: there are no launch params, and every
Mini App call has nowhere to go. In dev, `src/dev/telegram-env.ts` mocks the
environment:

- launch params and initData (signed, see below);
- CloudStorage, stored in `localStorage` under the prefix `tma-mock-cloud:`.
  To reset the dev wallet, clear those keys or run `localStorage.clear()`;
- biometry reports "not available", so the passcode flow is used;
- the QR scanner opens `window.prompt`, where you paste the QR text;
- theme follows the OS light/dark setting (sent as Telegram themeParams);
- Telegram's MainButton and SecondaryButton are drawn as a fake bottom bar
  (dashed top border). Clicking it works like tapping the native button;
- viewport and safe areas are answered (insets 0), fullscreen fails as
  unsupported, the home-screen check says unsupported, and SecureStorage answers
  UNSUPPORTED (like Telegram Desktop).

The mock uses `mockTelegramEnv` from `@tma.js/sdk-react` 3.x (`onEvent` hook).
All app calls to the SDK go through `src/shared/lib/telegram/` (spec 004).

The mock does nothing inside a real Telegram client or in production builds.

### One-time setup

1. Create a **dev bot** with @BotFather (`/newbot`), for example `gasless_dev_<you>_bot`.
   Never use the production bot token for local work.
2. Backend (`gasless-server-prod`): use the safe profile, never `.env` (it holds the mainnet bank key):
   ```bash
   cp .env.dev.example .env.dev   # TELEGRAM_BOT_TOKEN=<dev bot token>
   npm run dev:safe               # docker Postgres, migrations, no bank key, payout jobs off
   ```
   It listens on `PORT` (default 3000). See its `docs/specs/006-safe-local-dev.md`.
3. Frontend:
   ```bash
   cp .env.browser.example .env.browser.local
   # set DEV_BOT_TOKEN to the same dev bot token
   npm ci
   npm run dev:browser
   ```
4. Open https://localhost:5173. With a trusted mkcert certificate in `.dev-certs/` (this worktree
   or the main one; see `npm run dev:tg:local` below) there is no warning; otherwise accept the
   self-signed certificate once.

How the login works: on every page load the Vite dev server builds initData for
the fake user (`DEV_TG_USER_ID`, ...), signs it with `DEV_BOT_TOKEN` exactly as
Telegram does, and injects it into the page. The backend validates it with the
same token, so no auth bypass exists in the backend. The token stays on the dev
server (no `VITE_` prefix) and never reaches the bundle.

`/api` requests go to the Vite server, which forwards them to `DEV_API_PROXY_TARGET`.
This removes CORS and mixed-content problems, and also works through the tunnel.
The dev server refuses to start if `DEV_API_PROXY_TARGET` is not a local or private
address. Without a target, `/api` answers 502, so API-backed screens show their
error states (useful for UI work without a backend).

Browser mode listens on `localhost` only (IPv6 `[::1]`; use `localhost`, not `127.0.0.1`). It refuses to start if `VITE_API_BASE_URL` points anywhere but empty or a local address. Do not open the dev URL inside an iframe (editor preview panes): use a top-level tab. The injected login is valid for 30 days
on any backend that uses the same dev bot token, so keep the dev bot private and
don't share it with a staging backend.

In the browser there is no Telegram back button or settings button: use the
browser's back button and the in-app links.

If `DEV_BOT_TOKEN` is empty the app still opens, but initData is unsigned and API
calls return 403. The browser console prints a warning.

## 2. Real Telegram (`npm run dev:tg`)

```bash
brew install cloudflared            # once
npm run dev:tg
```

`dev:tg` checks `DEV_BOT_TOKEN` (refuses production bots), starts Vite in tunnel mode and a cloudflared
quick tunnel, points the **dev bot's** menu button at the tunnel URL and prints `https://t.me/<devbot>`.
Open it, tap the menu button. Ctrl+C stops everything and resets the menu button. Real Telegram provides
real launch params, so the mock stays off. The backend must use the same dev bot token, because Telegram
signs initData with the bot that opened the app.

Options (in `.env.browser.local`, see `.env.browser.example` and `docs/specs/006-real-telegram-dev.md`):
stable URL with a named tunnel (`DEV_TUNNEL_NAME`, `DEV_TUNNEL_HOST`), your own tunnel (`DEV_TUNNEL_URL`;
also set `DEV_TUNNEL_HOST` unless it is `*.ngrok-free.app`), per-user menu button (`DEV_TG_MENU_CHAT_ID`),
Telegram test server (`DEV_TG_TEST_ENV=1`), another port (`DEV_PORT`).

The manual way still works: `npm run dev:tunnel` + `npm run tunnel`, then paste the URL in @BotFather
(`/mybots` → bot → Bot Settings → Menu Button).

Since Bot API 10.2 Telegram methods only work from the Mini App's own origin. A new quick tunnel is a new
origin: close the Mini App and reopen it from the menu button after each restart.

In tunnel mode the dev server injects no login: real Telegram supplies initData,
and a stranger who opens the tunnel URL in a browser gets no session (`/api` needs initData signed by the
dev bot). Still, the tunnel exposes your dev server to the internet. Stop it when you are done.

Device checklist (debugging on iOS, Android, Desktop): `docs/testing-in-telegram.md`.

### Debug console on a phone

In tunnel mode, eruda (an in-page console) loads automatically inside Telegram.
Use the floating button. Anywhere else, add `?eruda` to the URL. Classic
`npm run dev` never loads it automatically.

For full devtools:
- **Android:** Telegram Settings → long-press the version number twice → enable WebView debug → `chrome://inspect` on your computer.
- **iOS:** Telegram Settings → tap the Settings icon 10 times → enable "Allow Web View Inspection" → Safari → Develop menu.
- **Telegram Desktop (Windows/Linux, beta):** Settings → Advanced → Experimental → "Enable webview inspecting" → right-click → Inspect.
- **macOS Telegram (beta):** click the Settings icon 5 times → enable "Debug Mini Apps".

## Environment variables

| Variable | Where | Meaning |
|---|---|---|
| `VITE_API_BASE_URL` | bundle | API origin. Empty in browser/tunnel mode, so calls go through the proxy |
| `DEV_API_PROXY_TARGET` | dev server only | backend the `/api` proxy forwards to |
| `DEV_BOT_TOKEN` | dev server only | dev bot token used to sign initData |
| `DEV_TG_USER_ID`, `DEV_TG_USERNAME`, `DEV_TG_FIRST_NAME`, `DEV_TG_LANGUAGE` | dev server only | fake Telegram user |
| `DEV_TG_START_PARAM` | dev server only | deep-link / referral start param |
| `VITE_POSTHOG_KEY` | bundle | PostHog project key. Empty = analytics off and posthog-js left out of the build. Use the dev project key locally |
| `VITE_POSTHOG_HOST` | bundle | PostHog ingestion host or reverse proxy. Default `https://eu.i.posthog.com` |
| `VITE_POSTHOG_REPLAY` | bundle | `1` = masked session replay on (all text and inputs masked, paused on seed/PIN/key screens). Default off |
| `DEV_TUNNEL` | dev server only | `1` = HMR over port 443, tunnel hosts allowed, no injected login (set by `dev:tunnel` and `dev:tg`) |
| `VITE_TRON_NETWORK` | bundle (dev only) | `shasta` (default) or `nile`; production builds are always mainnet. Match the backend's `TRON_NETWORK` |
| `DEV_TUNNEL_NAME`, `DEV_TUNNEL_HOST`, `DEV_TUNNEL_URL` | `dev:tg` | named tunnel / fixed host / your own tunnel |
| `DEV_TG_MENU_TEXT`, `DEV_TG_MENU_CHAT_ID`, `DEV_TG_KEEP_MENU`, `DEV_TG_TEST_ENV`, `DEV_FORBIDDEN_BOT_USERNAMES` | `dev:tg` | menu button text and scope, keep on exit, test server, refused bot usernames |
| `DEV_PORT` | dev server only | port instead of 5173 (5180 for `dev:mock`); also gives the server its own deps cache `node_modules/.vite-<port>` |
| `DEV_HTTPS` | dev server only | `1` = serve `dev:mock` over HTTPS (default plain http) |

## Files

- `src/dev/telegram-env.ts`: Telegram environment mock (dev only), dev options (`?theme=`, `?platform=`, `?vp=`)
- `src/dev/mock/`: mock API for `dev:mock` (scenarios, fixtures, handlers, dev panel)
- `vite/dev-preview.ts`: per-port deps cache, mkcert TLS, start-up error overlay, build guard against mock code
- `scripts/preview-branches.mjs`, `scripts/doctor.mjs`, `scripts/ui-score.mjs`
- `e2e/`: Playwright smoke tests and the UI-score harness
- `src/shared/lib/telegram/`: the only module that calls the Telegram SDK
- `src/dev/eruda.ts`: in-page console loader (dev only)
- `vite/dev-init-data.ts`: dev-server plugin that signs initData
- `scripts/dev-tg.mjs`: `npm run dev:tg`
- `.env.browser.example`: template for `.env.browser.local`

## Real Telegram on this computer, no tunnel (`npm run dev:tg:local`)

Telegram Desktop, Telegram for macOS and Telegram Web on the same computer can open a Mini App
served from `https://127.0.0.1`. Telegram refuses `localhost` as a menu-button URL, but accepts
`127.0.0.1`. The certificate must be trusted by the computer, so this mode uses mkcert:

```bash
brew install mkcert
mkcert -install          # once: adds a local CA to the system keychain (asks for your password)
npm run dev:tg:local     # creates .dev-certs/, starts Vite on https://127.0.0.1:5173, sets the dev bot's menu button
```

Open the dev bot in Telegram Desktop or macOS and tap "Open dev". Hot reload works. Phones cannot
reach `127.0.0.1` on your computer: use `npm run dev:tg` (tunnel) for iOS and Android.
