# Native Telegram SDK audit (Bot API ≤ 9.x, @tma.js/sdk-react 3.0.23 / sdk 3.3.0)

Owner question (2026-12-04): "Do we fully use the native SDK features? Maybe the phone keyboard and tons of other cool stuff."
Short answer: we already use most of the native surface (biometry, closing confirmation, swipe lock, fullscreen + safe areas, QR, share, write access, home screen, settings/back buttons, chrome colours, haptics). The two big gaps are **SecureStorage** (security) and **shareToStory / downloadFile** (growth / batch). All SDK access stays in `src/shared/lib/telegram/*`.

Value: H/M/L. Effort: S (< ½ day), M (1–2 days), L (spec + several days).

| Feature | Used? (file:line) | Value for us | Effort | Recommendation |
|---|---|---|---|---|
| **SecureStorage** (9.0, Keychain/Keystore) | Probe only: `shared/lib/telegram/capabilities.ts:16`, called in dev at `init.ts:73`. Nothing stored. | **H** – today the seed is `crypto-js AES(mnemonic, 6-digit PIN)` (EVP_BytesToKey MD5, 1 round; `shared/lib/crypto-js.ts:4`) in **CloudStorage** `wallet-storage` (`entities/wallet/model/store.ts:341`); the PIN hash is **unsalted MD5** in CloudStorage `passcode-storage` (`kernel/auth/utils/savePasscodeHash.ts:9`). Anyone who reads CloudStorage can brute-force 10⁶ PINs offline in seconds. | L | **Do it, via the migration spec below. Owner approval needed** (money-critical). |
| DeviceStorage (9.0) | No | M – per-device, non-synced key/value; right home for UI caches (balance cache, appearance) so they stop syncing via CloudStorage. Not for secrets. | S | Later, low priority. |
| BiometricManager | Yes: `shared/hooks/useBiometry.ts:17-83`, `kernel/auth/ui/PasscodeRequired.tsx:48`, `PasscodeSetupPage.tsx:93,210` | H – works, but **the biometric token is the plain PIN** (`useSettingsItems.ts:21`). | M | Keep; in the SecureStorage migration the token becomes the device-key handle instead of the PIN. |
| Closing confirmation | Yes: ref-counted `holdClosingConfirmation` (`closing.ts`) held in `useSendTransfer.ts:405`, `useExchange.ts:77`, `useCreateCheck.ts:47` | H – prevents closing mid-broadcast. | – | Done. (Covers the whole in-flight window, not only the form.) |
| disableVerticalSwipes | Yes, app-wide at `init.ts:56` | H – no accidental close on sheets, keypad, sign. | – | Done (app-wide is stricter than per-screen; keep). |
| Fullscreen + safeArea/contentSafeArea | Yes: `init.ts:90-97` (phones), CSS vars `init.ts:88`, `MainLayout.tsx:9-39`, `tokens.css:137-139` | H | – | Done. New: the stable viewport is re-requested on window resize (`init.ts` `refreshViewportOnResize`) – stale heights left a band under the keypad. |
| lockOrientation (8.0) | No | L – portrait-only UI; landscape on phones is rare. | S | Optional: `lockOrientation()` on mobile at init. |
| shareMessage (8.0, prepared inline msg) | Yes via `shareWithFallback`: `ShareReceiptButton.tsx:117`, `PaymentRequestForm.tsx:148` | H – rich receipts / payment requests. | – | Done where screens exist; needs the bot's `savePreparedInlineMessage` endpoint for every receipt (server). |
| shareToStory (7.8) | **Helper added**: `shared/lib/telegram/files.ts` `shareToStory` (+ tests). Not wired. | H – referral growth: story with a link widget. Host: Rewards "Share link" `RewardsHero.tsx:75`. | S (+ asset) | Wire once a story image exists (needs an https 1080×1920 PNG; server or static). Mobile-only; feature-detected. |
| downloadFile (8.0) | **Helper added**: `files.ts` `downloadFile` (+ tests). | M – batch report export. There is **no export today** (batch input is a pasted textarea, `Batch.components/Form.tsx:17`). | M | Wire when the batch report endpoint exists (needs an https URL with `Content-Disposition`). |
| requestWriteAccess | Yes: `useNotificationsPrompt.ts:134,159`, `useUsernameLookup.ts:45`, `FindByUsername.tsx:52` | H – bot DMs on incoming money. | S | Already prompted from the notifications card. Next: ask once right after the first successful receive/send (not done – budget). |
| requestContact | No | L – phone number is not useful for a TRON wallet; privacy cost. | – | Skip. |
| QR scanner | Yes: `SendRecipientScreen.tsx:116`, `ClaimCheckPage.tsx:135`, `useWalletImportForm.ts:75` | H | – | Done. |
| openTelegramLink / openLink | Yes: `links.ts:27-32`, 10+ sites (Tronscan, terms, wallets) | M | – | Done. |
| addToHomeScreen / checkHomeScreenStatus | Yes: `useAddToHome.ts:37-56`, result page `TransactionResultPage.tsx:328` | M | – | Done. `maybePromptAddToHomeScreen` is dead code: delete. |
| Haptics | Yes: impact 39 / notify 49 / selection 26 call sites; keypad per-key light impact + error on refusal | M | S | Consistent. Rule: selection for pickers/tabs, light impact for keys, notify success/error for outcomes. |
| Theme / header / bg / bottom bar colours | Yes: `MiniAppConfig.tsx:109-110`, `theme-provider.tsx:104`, `RewardsHero.tsx:34`, `hero-color.ts:14` | M | – | Done. `getAccentColor` unused. |
| Settings button | Yes: `init.ts:45-46`, `MiniAppConfig.tsx:148` | M | – | Done. |
| Main/Secondary button (native) | Mounted, kept hidden (`init.ts:47-52`); in-page pills instead | L | – | Keep in-page pills (design decision, CTA directly above the keypad). |
| hideKeyboard (9.1) | No | L – only the social AmountField / recipient input use the OS keyboard. | S | Call on submit of text fields (recipient, import) so the result screen does not open under a keyboard. |
| Accelerometer / Gyroscope / DeviceOrientation (8.0) | No (not exported by sdk-react 3.0.23 as components; raw `postEvent`) | L – subtle parallax on hero stickers; battery + permission-free but jittery. | M | Skip for now; CSS-only motion is enough. |
| Emoji status (8.0) | No | L | – | Skip. |
| Stars invoices | No | L – fees are TRX/USDT. | – | Skip. |
| Location | No | – | – | No. |

## The phone keyboard vs our keypad (amounts)

| | OS keyboard (`<input inputmode="decimal">`) | Our `Keypad` |
|---|---|---|
| WebView resize | Telegram iOS/Android resize the WebView when the keyboard opens: `viewport_changed` storms, the layout jumps, fixed CTAs move, sheets resize. Fullscreen makes it worse (content safe area changes). | None: the pad is part of the page, docked at the bottom. |
| Decimal separator | Locale-dependent (`,` vs `.`), some Android keyboards have no separator, iOS shows only the locale one; paste can bring anything. | We choose the separator per app language and parse into base units ourselves. |
| Haptics | System key clicks only; no error feedback. | Light impact per key, error haptic when a key is refused (too many decimals, max). |
| Desktop | Works. | Works: the same pad plus hardware keys (`captureKeyboard`: digits, `,` `.`, Backspace, paste). |
| What others do | — | Telegram Wallet and Walt both use a custom in-page pad for amounts and PINs. |

**Recommendation: keep the custom keypad** for every amount and PIN. Use the OS keyboard only for free text (address, username, memo) and call `hideKeyboard` on submit. The social prototype's `AmountField` (`features/social/ui/kit/AmountField.tsx:41`, request/check amount) should move to the shared Keypad when those screens are redesigned.

## SecureStorage migration spec (for owner approval – NOT implemented)

**Goal.** The PIN alone must not decrypt the seed from anything stored off-device.

**Design** (extends `docs/specs/004-sdk-v3-native.md:96-122`):
1. On a client where `detectSecureStorage()` = supported, create a random 256-bit device key `gasless_dk_v1` in SecureStorage.
2. Wrap the seed: `AES-GCM(key = HKDF-SHA256(deviceKey ‖ PBKDF2-SHA256(PIN, salt, ≥600k)), seed)`, blob versioned `v2`, stored in DeviceStorage (on device).
3. Replace the MD5 PIN hash with the GCM tag check (no separate hash).
4. The biometric token stores the device-key handle, not the PIN.
5. Desktop/Web (SecureStorage unsupported): stay on the current path until a server-assisted scheme exists.

**Migration** (on the next successful unlock, when the plain PIN is in memory):
1. Decrypt the v1 seed; write the v2 blob; **read it back and decrypt it** (verify); only then mark `migrated=v2`.
2. **Keep the v1 CloudStorage blob** for at least N releases as the fallback; delete only after an explicit, later step.
3. Any error → stay on v1, log, retry next unlock. Never block unlock on migration.

**Risks.**
- **Data loss**: SecureStorage is per device. Android loses the key on reinstall/clear data (iOS can `restoreItem`). If the v1 cloud blob is deleted and the user has no seed backup, funds are lost. Mitigation: require "backup confirmed" before deleting v1, and keep v1 until then.
- **Multi-device**: a second device has no device key → must keep v1 path or re-import from the seed.
- **Client lies**: Desktop/Web report 9.x but fail (already handled by the probe).
- **Timeouts** on SecureStorage calls → treat as unsupported for this session.
- Removing v1 still leaves the cloud copy brute-forceable until deleted: the security win arrives only when v1 is deleted, which is exactly when the data-loss risk appears. Decision needed: delete v1 only for users with a confirmed backup.

**Owner decisions needed:** (a) approve v2 scheme; (b) the v1 deletion policy; (c) Desktop/Web path.
