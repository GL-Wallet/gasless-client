# Local development

Three ways to run the Mini App, from fastest to most realistic.

| Mode | Command | Runs in | Backend | Use for |
|---|---|---|---|---|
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
4. Open https://localhost:5173 and accept the self-signed certificate once.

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
| `DEV_PORT` | dev server only | port instead of 5173 |

## Files

- `src/dev/telegram-env.ts`: Telegram environment mock (dev only)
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
