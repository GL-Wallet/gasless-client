# Local development

Three ways to run the Mini App, from fastest to most realistic.

| Mode | Command | Runs in | Backend | Use for |
|---|---|---|---|---|
| Browser | `npm run dev:browser` | Chrome/Safari on your machine | local backend via Vite proxy | UI/UX work, most bug fixes |
| Tunnel | `npm run dev:tunnel` + `npm run tunnel` | real Telegram on phone/desktop | local backend via Vite proxy | native features (haptics, back button, biometry, QR, safe areas), mobile webview bugs |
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
2. Backend (`gasless-server-prod`): in its local `.env` set
   `TELEGRAM_BOT_TOKEN=<dev bot token>`, check that `DATABASE_URL` is a local or dev
   database (not production), and start it with `npm run dev`. It listens on `PORT` (default 3000).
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

## 2. Tunnel mode (real Telegram)

```bash
brew install cloudflared            # once
npm run dev:tunnel                  # terminal 1: Vite with tunnel-friendly HMR
npm run tunnel                      # terminal 2: prints https://<random>.trycloudflare.com
```

In @BotFather for the **dev bot**: `/mybots` → bot → Bot Settings → Configure Mini App
(or Menu Button) → paste the tunnel URL. Open the dev bot in Telegram and launch
the app. Real Telegram provides real launch params, so the mock stays off. The
backend must use the dev bot token, because Telegram signs initData with the bot
that opened the app.

The tunnel URL changes on each run. For a fixed URL, use a named Cloudflare tunnel
or ngrok with a reserved domain.

In tunnel mode the dev server injects no login: real Telegram supplies initData,
and a stranger who opens the tunnel URL in a browser gets no session. Still, the
tunnel exposes your dev server to the internet. Stop it when you are done.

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
| `DEV_TUNNEL` | dev server only | `1` = HMR over port 443, tunnel hosts allowed, no injected login (set by `npm run dev:tunnel`) |
| `VITE_POSTHOG_KEY` | bundle | PostHog project key. Empty = analytics off and posthog-js left out of the build. Use the dev project key locally |
| `VITE_POSTHOG_HOST` | bundle | PostHog ingestion host or reverse proxy. Default `https://eu.i.posthog.com` |
| `VITE_POSTHOG_REPLAY` | bundle | `1` = masked session replay on (all text and inputs masked, paused on seed/PIN/key screens). Default off |

## Files

- `src/dev/telegram-env.ts`: Telegram environment mock (dev only)
- `src/shared/lib/telegram/`: the only module that calls the Telegram SDK
- `src/dev/eruda.ts`: in-page console loader (dev only)
- `vite/dev-init-data.ts`: dev-server plugin that signs initData
- `.env.browser.example`: template for `.env.browser.local`
