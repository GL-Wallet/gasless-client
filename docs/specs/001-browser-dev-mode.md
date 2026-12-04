# 001: Browser and tunnel dev mode
Status: in progress
Backlog: DX (prerequisite for UI/UX work)
Repos: gaslesswallet (only)

## Problem
The Mini App runs only inside Telegram. In a normal browser `retrieveLaunchParams()`
throws at module load (`src/shared/lib/axios.ts`), and every Mini App call
(CloudStorage, back button, theme) throws "Unable to determine current environment".
Each UI change therefore needs a deploy or a manual HTTPS setup on a phone, and
the API needs initData that the backend accepts.

## Change
- `src/dev/telegram-env.ts`: when `import.meta.env.DEV` and not inside Telegram,
  install a fake `TelegramWebviewProxy` (CloudStorage on localStorage, biometry
  unavailable, QR via prompt), then call `mockTelegramEnv` with launch params.
  Imported first in `src/app/main.tsx`.
- `vite/dev-init-data.ts`: a serve-only Vite plugin. It signs initData with
  `DEV_BOT_TOKEN` (Telegram HMAC algorithm) and injects it into index.html on
  each load. Checked against the backend's validator, `@telegram-apps/init-data-node`.
- Vite `/api` proxy to `DEV_API_PROXY_TARGET`. HMR `clientPort: 443` when `DEV_TUNNEL=1`.
- Scripts `dev:browser`, `dev:tunnel`, `tunnel` (cloudflared).
- eruda in-page console in dev only: inside Telegram, or with `?eruda`.
- Sentry runtime init: `MODE !== 'development'` → `import.meta.env.PROD`. This keeps
  the production behaviour, and Sentry stays off in the new `browser` mode.
  The Sentry build plugin is unchanged (release injection keeps working).
- After review (2 Opus reviewers): vite 5.3.5 → 5.4.21 (dev-server file-read and
  CORS CVEs); browser mode listens on localhost only; tunnel mode allows only
  tunnel hosts and injects no login; `/api` proxy target must be local/private;
  `/api` answers 502 without a target; mock answers all biometry requests, rejects
  non-string storage values, picks platform from user agent, and marks its own
  launch params; eruda auto-loads only in tunnel mode inside real Telegram;
  Telegram Analytics init skipped without a token.
- Docs: `docs/dev-setup.md`, `.env.browser.example`.

## Out of scope
- Upgrading `@telegram-apps/sdk-react` 1.x → `@tma.js/sdk-react` 3.x (separate spec).
- Fixing the splash hang in `src/app/_loaders/index.tsx` (separate spec, backlog D).

## Risks and rollout
- The production bundle must not contain the mock. Checked: the build output has no
  `tma-mock`, `__GASLESS_DEV_INIT_DATA__` or eruda strings (build without obfuscator).
- `DEV_BOT_TOKEN` must be a dev bot. Signing with the production token would let
  anyone who can open the dev page act as the fake user against any backend that
  trusts that token. This is documented in `.env.browser.example` and `docs/dev-setup.md`.
- No backend change and no auth bypass.

## Verification
- [x] Signed initData passes `validate()` from `@telegram-apps/init-data-node` and fails with a wrong token.
- [x] `tsc` (app and node configs) and eslint pass on the changed files.
- [x] Dev server injects initData, and `/api` is proxied.
- [x] Review round 1: runtime correctness + security (2 Opus agents); findings fixed.
- [x] UI-only run: onboarding → create wallet → home, send, exchange, settings, referral, batch screens render (screenshots in UX review).
- [ ] Manual: `npm run dev:browser` with a local backend → create wallet, view balance, open transfer screen.
- [ ] Manual: tunnel → open from the dev bot on iOS and Android, eruda visible.
