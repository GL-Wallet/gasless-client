# 004: Telegram SDK upgrade and native Mini App UX
Status: in progress (prototype on branch `proto/sdk-v3-native`)
Backlog: platform research items 4, 5, 6 (research-platform.md); DX
Repos: gaslesswallet (only)

## Problem
The app uses `@telegram-apps/sdk-react` 1.1.3 (SDKProvider + hooks). It predates
Bot API 8.0: no fullscreen, safe areas, home-screen shortcut, SecureStorage or
SecondaryButton. The primary actions are in-page buttons that sit under the
keyboard; there is no haptic feedback and no closing confirmation while money is
in flight. The theme ignores Telegram (forced dark by default).

## Version decision
Checked 2026-12-04 (`npm view`):
- `@tma.js/sdk-react` latest **3.0.23** (`rc` 4.0.0-rc.3), on `@tma.js/sdk` 3.3.0 / `@tma.js/bridge` 2.3.3.
- `@telegram-apps/sdk-react` 3.3.9 is frozen since 2025-12; the org moved to `@tma.js/*`.

We install **`@tma.js/sdk-react@^3.0.23`** (npm `latest`). docs.telegram-mini-apps.com
already documents the next major (4.x, npm `rc` only): `safe*` methods instead of
`*Fp`, `useComputed` instead of `useSignal`, `mockTelegramEnv({ onMethod })` instead
of `onEvent`, `init({ launchParams })`. Do not adopt the RC for a wallet. To make the
4.x step cheap, every SDK call is behind `src/shared/lib/telegram/` and the dev mock
(`src/dev/telegram-env.ts`); a 4.x upgrade should touch only those two places.
Types were checked against the installed 3.x `.d.ts` and sources, not the 4.x docs.

`@telegram-apps/analytics` 1.3.13 stays; it bundles its own `@telegram-apps/sdk` 1.1.3.
Upgrading or replacing it belongs to spec 002 WS E (PostHog).

## Change

### 1. Migration map (behaviour kept)
| 1.x call | Where | 3.x replacement |
|---|---|---|
| `<SDKProvider>` | `_providers` | removed; `initTelegram()` in `main.tsx` before render |
| `postEvent('iframe_ready')` | MiniAppConfig | `init()` (posts `iframe_ready`, handles `reload_iframe`, custom styles) |
| `postEvent('web_app_ready' / 'web_app_expand')` | MiniAppConfig | `miniApp.ready()`, `viewport.expand()` in `initTelegram()` |
| `postEvent('web_app_setup_main_button', {is_visible:false})` | MiniAppConfig | `mainButton.mount(); mainButton.hide()` |
| `postEvent('web_app_setup_back_button')` + `useBackButton()` `.show/.hide/.on('click')` | MiniAppConfig | `backButton.mount()`; `backButton.show/hide/onClick` (returns off) |
| `useSettingsButton()` `.on('click')` | MiniAppConfig | `settingsButton.mount/show/onClick`; listener now removed on re-render (1.x leaked one per route change) |
| `postEvent('web_app_setup_swipe_behavior', {allow_vertical_swipe:false})` | MiniAppConfig | `swipeBehavior.mount(); swipeBehavior.disableVertical()` |
| `postEvent('web_app_set_header_color' / 'set_background_color')` | MiniAppConfig | `miniApp.setHeaderColor / setBgColor / setBottomBarColor` (`setChromeColors`) |
| `useInitData()` `.user`, `.startParam` | `_loaders` | `getTelegramUser()`, `getStartParam()` (camelCase kept: `languageCode`, `username`) |
| `retrieveLaunchParams().initDataRaw` | `shared/lib/axios.ts`, `shared/api` | `getInitDataRaw()` (raw, unmodified) |
| `retrieveLaunchParams().platform` | `isDesktop` | `getPlatform()` |
| `User` type | `entities/user/model/store.ts` | `TelegramUser` from the facade |
| `initCloudStorage()` `.get/.set/.delete/.getKeys` | `kernel/cloud-storage`, `useSignOut`, `PasscodeSetup` | `cloudStorage.getItem/setItem/deleteItem/getKeys` (missing key still `''`) |
| `initBiometryManager()` | `shared/hooks/useBiometry` | `biometry.mount/requestAccess/authenticate/updateToken`; hook contract unchanged (`authenticate` → token or null, now from `{status, token}`) |
| `initQRScanner().open()` + `close()` | `qr-scanner-button`, `useWalletImportForm` | `qrScanner.capture({ capture: () => true })` → `scanQrCode()` |
| `useUtils().shareURL(url, text)` | ReferralCard, TransactionLink, TransactionListItem | `shareURL(url, text)` |
| `mockTelegramEnv({ themeParams, initDataRaw, version, platform })` + own `TelegramWebviewProxy` | `src/dev/telegram-env.ts` | `mockTelegramEnv({ launchParams, onEvent })` + `emitEvent` |

**Lenient launch params.** The 3.x schema requires initData `signature` (Bot API
8.0+). A client that omits it would make `retrieveLaunchParams()` and `init()`
throw and the app would not start. `launch.ts` reads launch params itself (URL,
navigation entry, session storage); if the SDK cannot parse them it gets a patched
copy with an empty `signature` in its own session-storage slot. The initData sent
to the backend is always the original string.

### 2. Native UX
- **BottomButton (MainButton)** via `useMainButton(params)`: transfer form "Send"
  (disabled while the form is invalid) → in the confirm drawer "Sign" (loader
  while signing, disabled until the relay fee is known); exchange ("Get TRX")
  "Buy" → "Sign" (loader); wallet setup "Create" (shine). Taps while loading or
  disabled are ignored (Telegram still reports presses on an inactive button).
- **SecondaryButton** via `useSecondaryButton`: wallet setup "Import" (7.10+).
- Each in-page button stays as the fallback and is hidden only when its native
  button is mounted. Buttons hide when the screen unmounts.
- Native button colours follow the app's monochrome primary (white on dark, black
  on light), not Telegram's blue `button_color` (`setBottomButtonColors`).
- **Haptics**: light impact on every native-button tap; `error` on failed form
  validation and wrong PIN; `success`/`error` on the transaction result screen.
- **themeParams → CSS vars**: `themeParams.bindCssVars()` (`--tg-theme-*`),
  `miniApp.bindCssVars()` (`--tg-bg-color`, `--tg-header-color`, `--tg-bottom-bar-color`).
  Tailwind exposes them as `tg-*` colours (`bg-tg-bg`, `text-tg-hint`, ...) with
  fallbacks. The shadcn tokens are not remapped (design-system work).
- **Theme**: the default is now Telegram's scheme (`themeParams.isDark`), the OS
  scheme outside Telegram. The home toggle is a manual override stored as before
  (`vite-ui-theme`); toggling back to Telegram's scheme clears it. Users who
  toggled before keep their stored choice. `useTheme().theme` is the resolved value,
  so existing consumers are unchanged.
- **Fullscreen + safe areas**: `viewport.mount()` (3 s timeout) + `bindCssVars()`;
  fullscreen requested on `ios`/`android` only (`FULLSCREEN_ON_MOBILE` in
  `init.ts`). `MainLayout` pads with `--tg-viewport-safe-area-inset-*` +
  `--tg-viewport-content-safe-area-inset-*` (0 px elsewhere).
- **Add to Home Screen**: on the result screen after a successful transfer or
  exchange, once per device (localStorage flag), only when
  `checkHomeScreenStatus()` is `missed`.
- **Closing confirmation**: `holdClosingConfirmation()` is reference-counted and
  module-scoped. Held from dispatch to settle of a transfer (inside the in-flight
  guard of `handleProcessTransaction`, so the standard-fee retry is covered) and
  for an exchange from passcode success to settle. Survives the route changes of the send flow.
- **SecureStorage**: capability detection only (`detectSecureStorage()`): version
  check plus a probe read, since Desktop/Web report 9.x but answer UNSUPPORTED.
  Logged in dev. No key is moved.

### SecureStorage design note (not implemented)
Today the mnemonic is AES-encrypted with the 6-digit passcode (crypto-js) and the
blob is in CloudStorage, which syncs through Telegram's servers. A 6-digit PIN
is brute-forceable offline by anyone who reads the blob. Biometry stores the
**plain passcode** as the biometry token.

Proposal for a later spec:
1. On devices where `detectSecureStorage()` is `supported` (iOS/Android, 9.0+),
   generate a random 256-bit device key and store it in SecureStorage
   (`gasless_dk_v1`). Wrap the wallet key with AES-GCM under
   `HKDF-SHA256(ikm = deviceKey || PBKDF2(passcode, salt, ≥600k), salt = random 16 B
   stored with the blob, info = "gasless/wallet-key/v1")`. The device-bound blob
   never leaves the device (DeviceStorage or SecureStorage, not CloudStorage).
2. Recovery on a new device must not be a PIN-wrapped copy in CloudStorage: a
   6-digit PIN has 10^6 values, so even PBKDF2 at 600k iterations falls to an
   offline GPU search in minutes to hours for anyone who can read CloudStorage
   (Telegram, or an attacker in the account). That is today's exposure, and a
   stronger KDF does not fix it. Options: (a) recovery only from the user's
   mnemonic backup (no key in CloudStorage at all); (b) wrap the CloudStorage copy
   with a high-entropy secret, such as a server-held share released only after
   rate-limited PIN checks. If a PIN-wrapped cloud copy is kept for compatibility,
   the spec must state that recovery stays PIN-strength. Version every blob so old
   ones stay readable.
3. Biometry token = device key handle, not the passcode.
4. Fallback: Desktop/Web keep the passcode-only path.
5. iOS `canRestore` (`restoreItem`) restores the device key after reinstall; Android
   cannot, so recovery uses the CloudStorage copy.
No migration of existing keys in this spec; the migration needs its own spec,
review of the crypto and a staged rollout.

### 3. Bot API 10.2 origin lock
10.2 (2026-07-14): "disallowing the usage of Mini App methods from origins
different from the original Mini App domain", on for all apps from 2026-07-20,
opt-out in the BotFather Mini App (then the bot is responsible for not linking to
untrusted sites). What this app needs:
- All Mini App methods are called from the single SPA origin (`dist/` served by
  Caddy). No iframes, no cross-origin redirects, no second payment domain. The API
  (`VITE_API_BASE_URL`) and TronGrid are only fetched; fetches are not Mini App methods. OK.
- The BotFather Mini App / menu URL must be the **exact host that serves the app**.
  A redirect (Railway domain → custom domain, or `www` ↔ apex) would load the app on
  a different origin from the registered one and its methods would be refused. Check
  the production URL in BotFather against the final host after redirects.
- External links: tronscan links are shared through `shareURL` (Telegram sheet),
  fine. `ErrorState` uses `<a target="_blank">` for the support link; inside the
  webview that can navigate away. Use `openLink`/`openTelegramLink` there (follow-up,
  owned by spec 002).
- Dev tunnel: the BotFather dev URL is set to the tunnel host itself, so it matches.
  A tunnel URL change requires updating BotFather (already documented).
- Do not opt out.

### 4. Dev mock
`src/dev/telegram-env.ts` now uses `mockTelegramEnv({ launchParams, onEvent })`
(3.x API) and `emitEvent`. Version 9.1. It answers CloudStorage, theme, viewport,
safe areas, fullscreen (fails: UNSUPPORTED), biometry (unavailable), QR
(`window.prompt`), home screen (`unsupported`) and SecureStorage (`UNSUPPORTED`,
like Desktop). It draws a **fake bottom bar** for MainButton/SecondaryButton
(dashed top border) that emits `main_button_pressed`/`secondary_button_pressed`,
shrinks `#root` and lifts bottom sheets like the real webview. Dev initData from
`vite/dev-init-data.ts` now includes a placeholder `signature` (inside the HMAC
data-check-string, so the backend hash check still passes).

### 5. Merge with sprint 1 (spec 002, branch feat/tgui)
- Native buttons moved onto the sprint 1 screens: wallet setup Create (MainButton,
  loader while `useWalletSetupActions` is busy) and Import (SecondaryButton);
  transfer Send is enabled only when the form is valid and there is no
  `disabledReason` (the reason text stays visible under the hidden in-page button);
  exchange Buy keeps the sprint 1 "why disabled" hint. Onboarding buttons stay in-page.
- Result screen haptics follow the outcome module: `submitted` success, `failed`
  error, `unknown` warning. Home-screen prompt only after `submitted`.
- Exchange closing hold shares the `finally` with the sprint 1 in-flight ref.
- Sprint 1 code ported off 1.x: startup loader and AnalyticsBridge read the user
  and platform from `launch.ts`; the notifications prompt uses
  `canRequestWriteAccess`/`requestWriteAccess` (facade) and `allowsWriteToPm` from
  `getTelegramUser()`; the user store deletes with `cloudStorage.deleteItem`.
- `backButton`, `settingsButton`, `cloudStorage`, `biometry` are re-exported from
  the facade, so nothing outside `src/shared/lib/telegram/` and `src/dev/` imports
  the SDK package. The dev mock answers `web_app_request_write_access` (confirm()).

## Out of scope
- `@tma.js/sdk-react` 4.x (RC). Moving the wallet key to SecureStorage. Remapping
  shadcn colour tokens to Telegram colours. Analytics SDK upgrade.
- DeviceStorage cache, `hideKeyboard`, `shareMessage`, `requestWriteAccess`.

## Risks and rollout
- **Startup**: `initTelegram()` runs before render; every call is wrapped, so an
  unsupported feature logs (dev) and is skipped. Launch-param parsing is lenient (see 1).
- **Theme default changes** for users who never toggled (dark → Telegram's scheme).
  Light mode is less exercised in this UI.
- **Fullscreen** changes the layout on phones (Telegram header floats over content,
  padded by safe-area vars). Flip `FULLSCREEN_ON_MOBILE` to `false` if it looks wrong.
- **Bottom buttons**: one screen drives each button at a time. Old clients without
  SecondaryButton keep the in-page Import button.
- **Closing confirmation** starts after the passcode in both flows: leaving the
  passcode screen with Back never resolves `authenticate()`, so a hold taken
  earlier would never be released (found in review).
- **Double taps**: transfer and exchange use a synchronous ref guard in addition
  to `isSigning` (two native taps can arrive before a re-render). The module-level
  `inFlightTransfers` guard is unchanged.
- Wallet-setup Create has no loader: the flow leaves the screen for passcode setup
  and comes back as a new mount.
- **Relabel cooldown**: native taps within 700 ms of a label change are ignored,
  so a fast double tap on "Send" cannot hit "Sign" before the drawer is seen
  (found in review).
- **SDK init failure inside Telegram** (launch params present, `init()` fails)
  renders a blocking "update Telegram and reopen" screen instead of the app:
  otherwise CloudStorage calls fail silently and an existing user would land on
  wallet setup (found in review).
- After an in-app reload, SecondaryButton and closing confirmation are reset after
  mount (the SDK restores state from sessionStorage without posting it).
- Money logic is unchanged: the in-flight guard, standard-fee retry and
  indeterminate-outcome handling are untouched; only the closing hold is added inside.

## Verification
- [x] `tsc -b`, eslint (0 errors) on changed files, `npm run build` passes; prod
  bundle has no `tma-mock` / `__GASLESS_DEV_INIT_DATA__` / probe strings.
- [x] Browser (`npm run dev:browser`, Playwright iPhone 13, dark + light): create
  wallet via native Create → passcode → seed → home; transfer Send disabled →
  enabled → validation error haptic; TRX confirm drawer shows native Sign →
  passcode → closing confirmation on/off around the send → result error haptic;
  exchange Buy (disabled without exchange info); result success haptic.
- [ ] Real device (tunnel, dev bot): iOS + Android + Desktop + Web A/K — see the
  checklist in the final report of the prototype (bottom buttons above keyboard,
  loader, haptics, fullscreen header overlap, safe areas, closing dialog, biometry
  unlock, QR scan, CloudStorage read of an existing wallet, A2HS prompt on Android).
- [x] Review round: 2 Opus reviewers (runtime + security). Fixed: exchange closing hold
  leak, relabel double tap, sync tap guards, init-failure screen, restored button/closing
  state, patched initData never read back for auth, SecureStorage note (PIN-strength recovery).

## Sources
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk/migrate-from-telegram-apps
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk/migrate-from-v3 (4.x changes, for the next step)
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk-react
- https://docs.telegram-mini-apps.com/packages/tma-js-bridge/environment (mockTelegramEnv, isTMA)
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk/features/viewport (mount, bindCssVars, fullscreen, insets)
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk/features/main-button
- https://docs.telegram-mini-apps.com/packages/tma-js-sdk/features/secure-storage
- https://core.telegram.org/bots/webapps and https://core.telegram.org/bots/api-changelog (Bot API 10.2)
- Installed typings/sources: `node_modules/@tma.js/{sdk,bridge,transformers}` 3.3.0 / 2.3.3
