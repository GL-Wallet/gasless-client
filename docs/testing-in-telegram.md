# Testing in real Telegram: iOS, Android, Desktop

Start with `npm run dev:tg` (see `docs/dev-setup.md`), then open the dev bot and tap its menu button.

## Before each session
- [ ] Backend runs with the safe profile: `npm run dev:safe` in gasless-server-prod (no bank key, local DB, jobs off).
- [ ] `.env.browser.local`: `DEV_BOT_TOKEN` = the **dev** bot token, the same one as the backend's
      `TELEGRAM_BOT_TOKEN`; `DEV_API_PROXY_TARGET` = the backend URL; `VITE_TRON_NETWORK` = backend's `TRON_NETWORK`.
- [ ] `dev:tg` printed "Ready". Close any Mini App still open from an earlier tunnel (old origin, see spec 006).
- [ ] Use a test wallet only (testnet). Never import a wallet holding mainnet funds into a dev bot.

## In-page console (all platforms)
eruda loads automatically in tunnel mode inside Telegram: tap the floating gear button.
Console, Network (shows `/api` calls and status codes), Resources (localStorage), Elements.
Add `?eruda` to the URL to force it elsewhere.

## Android
- [ ] Phone: Developer options → USB debugging on. Connect by cable.
- [ ] Telegram: Settings → scroll to the bottom → press and hold the version number twice →
      enable **Enable WebView Debug**.
- [ ] Computer: Chrome → `chrome://inspect/#devices` → the Mini App webview → **inspect**.
- Checks: back button, haptics, biometry prompt, QR scanner (camera permission), keyboard over inputs,
  safe areas with gesture navigation, dark theme.

## iOS
- [ ] Telegram: tap the Settings tab 10 times → debug menu → enable **Allow Web View Inspection**.
      (Older builds: use Telegram Beta / TestFlight.)
- [ ] iPhone: Settings → Safari → Advanced → **Web Inspector** on.
- [ ] Mac: Safari → Settings → Advanced → "Show features for web developers". Connect the phone by cable,
      then Develop → your iPhone → the Mini App page.
- Checks: Face ID / Touch ID flow, swipe-down-to-close vs scroll, keyboard and safe areas (notch, home
  indicator), CloudStorage persistence after closing and reopening, copy/paste of addresses.

## Telegram Desktop (Windows / Linux, Qt app)
- [ ] Install the Beta version. Settings → Advanced → Experimental settings → **Enable webview inspecting**.
- [ ] Open the Mini App → right-click → **Inspect**.
- Not available in the macOS Qt build.

## Telegram for macOS (native app)
- [ ] Click the Settings icon 5 times → Debug menu → **Debug Mini Apps**.
- [ ] Open the Mini App → right-click → **Inspect Element**.

## Telegram Web (web.telegram.org/k or /a)
- The Mini App runs in an iframe: use the browser's own devtools (select the iframe context in the console).

## Logs
- Frontend: eruda console, or the inspector's console. `[dev]` lines come from the dev helpers.
- Backend: the `dev:safe` terminal (pino, one line per log). Look for `[OP:...]` operation ids.
- Vite: the `dev:tg` terminal shows proxy errors (`http proxy error` = backend not running or wrong port).
- `/api` answers 401 "requires Telegram initData signed by the dev bot": the bot that opened the Mini App
  is not the one in `DEV_BOT_TOKEN`.
- `/api` 403 from the backend: backend `TELEGRAM_BOT_TOKEN` differs from the frontend's `DEV_BOT_TOKEN`.

## Per-release smoke pass
- [ ] Onboarding: create wallet, passcode, biometry on/off.
- [ ] Home: balance loads (testnet USDT from a faucet), history loads.
- [ ] Receive: QR shown, address copies.
- [ ] Send: QR scan, amount validation, fee shown. A full send needs the tronergy sandbox setup (backend spec 006).
- [ ] Back button on every screen; settings; language switch; dark/light theme.
- [ ] Close and reopen the Mini App: wallet still there (CloudStorage).
