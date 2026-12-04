# 006: Test in real Telegram during development
Status: in progress (branch dx/real-telegram)
Backlog: DX (follows [001](001-browser-dev-mode.md))
Repos: gaslesswallet (this spec), gasless-server-prod (`docs/specs/006-safe-local-dev.md`: safe backend profile)

## Problem
001 made the browser mode work, but testing inside real Telegram still took five manual steps per run:
start Vite in tunnel mode, start cloudflared, copy the random URL, paste it into @BotFather, find the bot.
The backend had no safe way to run locally (its `.env` holds the mainnet bank key), and both sides
were hard-wired to Shasta in dev.

## Change
**`npm run dev:tg`** (`scripts/dev-tg.mjs`):
1. Reads `.env.browser.local` (Vite `loadEnv`, mode `browser`). Calls `getMe` with `DEV_BOT_TOKEN` and always refuses
   `GaslessWalletBot` plus any names in `DEV_FORBIDDEN_BOT_USERNAMES`. The token is never printed: Bot API
   network errors are reported without fetch's message, which can quote the URL.
2. Starts Vite in tunnel mode (`--mode browser`, `DEV_TUNNEL=1`; no injected login, `/api` needs dev-bot-signed initData).
3. Starts a tunnel:
   - default: cloudflared quick tunnel, URL parsed from its output (`https://<random>.trycloudflare.com`);
   - `DEV_TUNNEL_NAME` + `DEV_TUNNEL_HOST`: named Cloudflare tunnel, stable URL;
   - `DEV_TUNNEL_URL`: a tunnel you run yourself (ngrok, ...); cloudflared is skipped.
4. Waits until the tunnel answers (up to 60 s), then `setChatMenuButton` with
   `{type: 'web_app', text: DEV_TG_MENU_TEXT, web_app: {url: <tunnel>/?v=<timestamp>}}` (cache-busting).
   Scope: all users of the dev bot, or only `DEV_TG_MENU_CHAT_ID`.
5. Prints `https://t.me/<devbot>`. Ctrl+C stops Vite and the tunnel and resets the menu button to
   `default` (`DEV_TG_KEEP_MENU=1` to skip).
Only the dev bot is ever called. Nothing touches the production bot.

Other changes:
- `DEV_TUNNEL_HOST` is allowed by Vite `allowedHosts` and `devAccessGuard` (tunnel mode only).
- `DEV_PORT`: dev server port (default 5173) for running next to another worktree.
- `DEV_TG_TEST_ENV=1`: Bot API calls go to `.../bot<token>/test/<method>` (Telegram test server).
- `VITE_TRON_NETWORK` (`shasta` default, or `nile`) in dev builds. **Production builds are always mainnet**
  (`import.meta.env.PROD`), so a stray variable cannot switch the shipped wallet. Tronscan links follow the
  network (`shasta.tronscan.org`, `nile.tronscan.org`). Must equal the backend's `TRON_NETWORK`.
- Docs: `docs/dev-setup.md` (tunnel section), `docs/testing-in-telegram.md` (device checklist), `.env.browser.example`.

### Telegram test environment (optional)
A separate Telegram universe: separate account (created from a phone), separate @BotFather, separate
tokens, its own CloudStorage. Useful to keep wallet experiments away from your real account.
- Account: iOS: tap Settings 10 times → Accounts → Login to another account → Test. Telegram Desktop:
  Shift+Alt+right-click "Add Account" → Test Server. macOS app: tap Settings icon 10 times → Debug menu,
  Cmd+click "Add Account".
- Create the dev bot with the test-server @BotFather.
- Frontend `DEV_TG_TEST_ENV=1`; backend `TELEGRAM_TEST_ENV=1` (Telegraf `testEnv`). initData is signed the
  same way, so validation does not change.
- The test server also accepts `http://` and IP Mini App URLs, but this dev server is HTTPS with a self-signed
  certificate that mobile webviews reject, so keep using the tunnel.
- `t.me` links do not open test-server bots; search the bot inside the test account.

### Bot API 10.2 origin lock (2026-07-20)
Telegram now refuses Mini App method calls from origins other than the Mini App's own URL. For tunnels:
- The origin is the tunnel host. Vite serves the page, assets, HMR and the `/api` proxy from that one
  origin, so the app works. Do not redirect the webview to `localhost`, a LAN IP or the production domain:
  Telegram methods (CloudStorage, back button, biometry, QR) stop working there.
- A quick tunnel gets a new origin each run. Anything that still points at the old URL fails: a Mini App
  already open, an inline `web_app` button sent earlier, a Main Mini App URL set in @BotFather. Close the
  Mini App and reopen it from the menu button that `dev:tg` just set.
- `startapp` deep links (`t.me/<bot>?startapp=...`, `t.me/<bot>/<app>`) open the Main Mini App / app URL
  configured in @BotFather, not the menu button. To test referral deep links, use a named tunnel (stable
  `DEV_TUNNEL_HOST`) and set that URL once in @BotFather for the dev bot.
- The @BotFather opt-out exists. Do not use it for the production bot.

### Named tunnel (stable URL), one time
Needs a domain on Cloudflare. Note: once `~/.cloudflared/config.yml` exists, cloudflared may refuse quick
tunnels; `dev:tg` warns about it.
```bash
cloudflared tunnel login
cloudflared tunnel create gasless-dev-<you>
cloudflared tunnel route dns gasless-dev-<you> gasless-dev-<you>.<your-domain>
# .env.browser.local
DEV_TUNNEL_NAME="gasless-dev-<you>"
DEV_TUNNEL_HOST="gasless-dev-<you>.<your-domain>"
```

## Out of scope
- Creating bots or tokens (owner, @BotFather).
- Main Mini App / `startapp` automation (BotFather only, no Bot API method).
- A shared staging environment.

## Risks and rollout
- The menu button is bot-wide by default. Several developers on one dev bot overwrite each other: set
  `DEV_TG_MENU_CHAT_ID` to your own user id, or use one dev bot each.
- While the tunnel runs, the dev server is public. Static files and source are readable by anyone with the
  URL; `/api` needs initData signed by the dev bot. Stop `dev:tg` when done.
- `DEV_FORBIDDEN_BOT_USERNAMES` only blocks known production usernames. A production token under another
  name would pass: never paste it into `.env.browser.local`.
- The production bundle is unchanged except the TRON constants module, which now picks mainnet through
  `import.meta.env.PROD` (production build checked: `vite build` succeeds).

## Verification
- [x] `tsc -b` and eslint on changed files.
- [x] `vite build` (production) succeeds.
- [x] `dev:tg` with a fake cloudflared and a fake Bot API: URL parsed, `setChatMenuButton` sent with the
  tunnel URL, t.me link printed, Ctrl+C resets the menu button to `default`; a `GaslessWalletBot` getMe is refused.
- [x] Through the tunnel host: page 200, `/api` with dev-bot initData → proxied to the safe backend, 200;
  `/api` without initData 401; foreign Host 403; no initData injected.
- [x] Review round 1 (2 Opus agents). Fixed: token could leak through fetch errors with a bad
  `DEV_TG_API_ROOT`; custom forbidden list dropped the production bot; `api.trycloudflare.com` from
  cloudflared error lines parsed as the tunnel URL; menu button not reset when interrupted during
  `setChatMenuButton`; non-numeric `DEV_TG_MENU_CHAT_ID`. Not verified against an official source: the exact
  Bot API 10.2 wording (taken from the project's research notes).
- [ ] Owner: real dev bot + `brew install cloudflared`, open on iOS, Android, Desktop (checklist in
  `docs/testing-in-telegram.md`).
