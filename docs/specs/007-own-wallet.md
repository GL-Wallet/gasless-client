# 007: Use Gasless with your own wallet (TronLink, WalletConnect, DApp browsers)
Status: prototype on branch `proto/own-wallet` (based on `feat/tgui`). Not pushed.
Update (015): merged into `ui/own-wallet` (b47275f). The UI in §6 is replaced by spec
015 (TGUI connect sheet, wallet switcher, signing sheet). The signer, the tamper
checks (§3–5), storage (§7) and the plain web (§8) are unchanged. See "Changes after
the merge" at the end.
Repos: gaslesswallet (client). The backend changes are listed below and are NOT done.
Decision (owner): ignore Telegram's TON-only wallet rule (Mini App policy §7). External
TRON wallets work inside the Mini App and in a plain web build, from one codebase.

## Problem
Today Gasless only works with a wallet created or imported in the app. The mnemonic is
encrypted with the passcode and kept in Telegram CloudStorage. People who already keep
USDT in TronLink, Trust Wallet and similar apps must move funds, or give a recovery
phrase to a new app, before they can use the relay. Both are friction and a trust problem.

## What the prototype does
1. **Signer abstraction** (`src/kernel/signer`). A `Signer` is
   `{ address, kind, external, signTransaction(tx, {request, signal}), signMessage? }`.
   - The mnemonic wallet is one implementation (`createMnemonicSigner`). It calls
     `tronWeb.trx.sign(tx, key)` as before, so its output is the same.
   - The transfer, TRX send and exchange flows get a signer from `useObtainSigner()`.
     They never read the key.
   - In-app wallets keep their old tx parameters: relay fee limit 100 TRX, direct send
     150 TRX, TronWeb's default 60 s expiration.
2. **External signers**:
   - `@tronweb3/tronwallet-adapter-{tronlink,tokenpocket,okxwallet,bitkeep}` for
     injected wallets (extension or the wallet's DApp browser).
   - `@tronweb3/walletconnect-tron` for WalletConnect. It uses the `tron` namespace and
     `tron_signTransaction` / `tron_signMessage`.
   - All of them load lazily, so they are not in the startup bundle. With
     `VITE_WC_PROJECT_ID` set, WalletConnect + Reown is a separate ~1.2 MB chunk.
   - Adapters run with `openAppWithDeeplink:false` and `openUrlWhenWalletNotFound:false`.
     Our own code opens every link through `openExternalLink`, which uses Telegram
     `openLink` inside the Mini App.
3. **Sign only, never broadcast by the wallet.** The flow asks the wallet for
   `signTransaction` only. The relay path is:
   - build the USDT transfer and ask for signature 1 of 2;
   - build the TRX fee transfer to the deposit address and ask for signature 2 of 2;
   - check both txs again, then POST `/transfer` (web) or `/transfer/:userId` (Telegram).
4. **Tamper detection** (`verify.ts`, `assembleSignedTransaction`). We submit OUR
   unsigned tx plus the wallet's signature, and only after these checks pass:
   - Our own tx is consistent (`txCheck`) and owned by the connected address.
   - If the wallet returns a `txID`, `raw_data_hex` or `raw_data`, it must be identical
     to ours. Otherwise the code is `WALLET_ALTERED_TX`.
   - There must be exactly one 65-byte signature, and `ecRecover` must give the
     connected address. Otherwise the code is `WALLET_WRONG_SIGNER`.
   - At least 2 min must be left before the tx expires. Otherwise the code is
     `WALLET_TX_EXPIRING`.
   - Wallet results come in several shapes and are unwrapped: the plain tx,
     `{result}` from WalletConnect, and the legacy nested `{transaction}`.
   - The wallet gets a `structuredClone` of the tx, because TronLink signs in place.
5. **Timing**:
   - External txs are built locally (`txLocal`, only `wallet/getblock` from the node).
     Expiration is 15 min and the fee limit is 40 TRX.
   - Each prompt has a 5 min timeout (`WALLET_TIMEOUT`).
   - The user can press Cancel (`WALLET_CANCELLED`, through an AbortSignal).
   - Before sending, both txs are checked again for time left.
   - All signer errors happen before anything is sent. The result screen says
     "Transfer not sent, nothing left your wallet" and shows the error code.
6. **UI**:
   - "Connect wallet" appears on onboarding, on wallet setup and in the wallet switcher
     (Add wallet drawer). The connect page is `/connect-wallet?entry=…&wallet=…&reconnect=…`.
   - The connect page has three parts: detected injected wallets; WalletConnect (QR on
     desktop, wallet buttons with universal links on mobile, a copy-link button); and
     "Open Gasless in <wallet>" DApp-browser deep links, or "Get <wallet>".
   - A connected wallet has a badge (wallet name) on the home card and in the switcher.
     It has no passcode, no backup items, no private-key export and no biometrics.
     Settings says "Disconnect" for it.
   - The confirm drawer lists "Your wallet will ask you to sign 2 transactions": the
     payment (amount → recipient) and the Gasless fee (amount → fee address). It says
     the user only signs, that each tx is valid for about 15 min, to reject anything
     different, and that we never ask for a phrase, approvals or permission changes.
   - The in-progress screen shows "Request X of Y — Confirm in your wallet", an
     "Open wallet" button (WalletConnect) and Cancel. Inside Telegram it also says to
     come back to Telegram after signing.
   - On the web, the import, seed-phrase, passcode and backup routes redirect to
     `/connect-wallet`.
   - The web sign-in token is sent only for the active wallet. It is cleared on
     sign-out and when its wallet is removed.
   - Batch ("Multiple") and Referral are hidden for connected wallets (batch signs N+1
     txs with the in-app key; follow-up).
7. **Storage and sessions**:
   - `wallet-storage` keeps the pre-007 format (mnemonic wallets only, no `kind`), so
     a rollback or a cached old bundle never meets a wallet without `encryptedMnemonic`
     and never resets the list.
   - Connected wallets and the active-wallet pointer go to `wallet-storage-connected`.
   - Entries are parsed one by one. Unknown entries are written back untouched.
   - After a storage read error, nothing is written for the rest of the session.
   - Cancel on the signing prompt goes back with "Cancelled. Nothing was sent."
   - Sign-out also ends the connected wallets' sessions.
   - The WalletConnect session is kept by the library (IndexedDB/localStorage).
     `checkConnectStatus()` restores it on reload without a new pairing.
   - Our wallet list stores `{kind, address, name, wcWalletId?, peerName?}`, never keys.
   - A `disconnect` event from the wallet, or removing the last wallet of that kind,
     calls `disconnectWallet`.
   - A missing session at send time shows a toast and goes to
     `/connect-wallet?reconnect=<kind>`.
8. **Plain web** (no Telegram launch params):
   - `setRuntimeMode('web')` is set in `main.tsx`.
   - Storage is localStorage (`gasless-web:` prefix) instead of CloudStorage.
   - Mnemonic wallets are filtered out on load and on save, and the store refuses to
     create one. Only connected wallets exist on the web.
   - The user loader and the "no initData" error are skipped.
   - Native Telegram buttons get `null` and the in-page buttons show instead.
   - `dev:browser` with `?web=1` runs the plain web mode (`?web=0` resets it).
9. **Web auth client** behind `VITE_WEB_AUTH=1` (`src/kernel/web-auth`). Contract below.
   `VITE_WEB_AUTH_MOCK=1` (DEV only) answers it in the browser. Without the flag, web
   users stay anonymous and the relay POST `/transfer` works without a user.

## Signer contract and the /v2 API (gap)
The backend has a /v2 API on `feat/v2-api` (gasless-server spec 010, §11 is the client
contract). This prototype stays on today's `POST /transfer`. The Signer is shaped so
that a v2 adapter needs no UI change:
- `signTransactions(items: {tx, request}[], {signal, onRequest})` returns the signed
  txs in order, all or nothing.
  - Each tx is signed exactly as given and verified like `signTransaction`: same
    bytes, one signature recovering to the owner, time left.
  - `onRequest` drives the "Request X of Y" prompt.
  - Today's relay path already calls it (`signBatch`) with [payment, fee]. A v2 adapter
    would call it with the server's `unsigned[]` in server order (fee first).
- `signMessage(message)` returns a signMessageV2 signature, verified to recover to the
  address. It works for `/v2/auth/verify`.

What a v2 adapter still needs (not built):
1. **Check server-built txs before prompting.** Today we sign txs we built ourselves.
   With v2 the server builds them, so the client must decode each `unsigned[i].tx`
   and match it to the quote before asking the wallet:
   - payment: `transfer(to, amount)` on the USDT contract, owner = `from`;
   - fee: `fee` `feeToken` to `feeAddress`, and nothing else (no approve, no other
     contract, a sane `fee_limit`, expiration ≤ ~20 min).
   Otherwise a compromised server could get a different tx signed.
   `assembleSignedTransaction` already checks the owner, `txCheck`, exact bytes and
   the signer. It does not check intent.
2. **Sign-in format differs.**
   - v2 uses `/v2/auth/nonce` + `/v2/auth/verify {address, signature, nonce}` →
     `Authorization: Bearer <jwt>`, valid 15 min.
   - This client uses `/auth/wallet/challenge|verify` → `Authorization: Wallet <token>`,
     and `checkChallenge` accepts only our exact SIWE-like template.
   - The v2 message format must be agreed (domain, `URI: https://<V2_AUTH_DOMAIN>`,
     chain, nonce, expiry) and `checkChallenge` adjusted. Otherwise the client refuses
     to sign it.
3. **Ops polling.**
   - `submit` answers 202 even when the op is already FAILED or CONFIRMED (repeat
     submit). Read `status` in the body, never the HTTP code.
   - Persist `opId` before submitting. Poll `/v2/ops/:opId` (2–3 s, then 10 s).
   - Never show "failed" while the status is SUBMITTED, FEE_SENT, SENT or UNKNOWN.
   - Keep polling a FAILED op until `expiresAt`, because it can still become
     CONFIRMED. This maps to our `indeterminate` outcome.
4. **Credit mode** (one signature) and the `recentSimilarOpId` / `DUPLICATE_INTENT`
   confirmations are new UI states.
5. **No client-side tx building or expiration changes** in v2. Do not call
   `extendExpiration` on server txs. Our builders are used only on the v1 path.

## Environment
| Var | Meaning |
| --- | --- |
| `VITE_WC_PROJECT_ID` | Reown/WalletConnect Cloud project id. Empty means WalletConnect is hidden. Never commit a real id; set it in the hosting env. Allow-list the app origins (Mini App host, web host) in the Reown dashboard. |
| `VITE_WEB_AUTH` | `1` = sign in with the wallet on the plain web. |
| `VITE_WEB_AUTH_MOCK` | `1` = DEV-only browser mock of `/auth/wallet/*`. Ignored in production builds. |

In DEV, WalletConnect requests **Shasta** (`tron:0x94a9059e`) and the app uses Shasta
nodes. Production requests Mainnet (`tron:0x2b6653dc`).

## Backend changes needed (not done)
Checked read-only against `gasless-server` `apps/app/src/transfer`:
- `POST /transfer` and `/transfer/:id` take `{signedTrxTransaction, signedUsdtTransaction}`.
- `AuthMiddleware` only reads `tma` initData. `OptimizationGuard` is a feature flag.
- The intent key is `sha256(owner:data)` with a 300 s TTL.
- The relay rejects "expires too soon".

What to change:
1. **Fee payer must be the USDT sender.** `validateFeeTx` must require
   `fee.owner_address == usdt.owner_address`.
   - Today a third party could pay the fee for someone else's signed USDT tx. That is
     harmless for the user but breaks accounting.
   - External wallets make mixed payloads more likely (a wallet that switched accounts).
     The client already refuses this case (WRONG_SIGNER).
2. **Expiration window.** Accept a USDT/fee expiration up to 20 min ahead (the client
   uses 15 min), and keep the "too soon" check (the client needs ≥ 2 min).
   - Reject an expiration more than 24 h ahead (the TRON maximum).
   - Make the fee tx expire no earlier than the USDT tx minus the budget, or simply
     check both.
3. **Never broadcast the fee before the USDT tx is accepted** (unchanged). Add a guard:
   if the USDT txID is already on chain or in the mempool (the wallet broadcast it
   itself), answer `409 ALREADY_BROADCAST` with the txid. Do not keep the fee in that
   case. Some wallets have an "auto-broadcast" option.
4. **Anonymous transfers** (`POST /transfer`, no user) must have their own rate limit
   per owner address and per IP, for example 10/min and 100/day. Log them with
   `source: web`.
5. **Wallet auth** (only needed if `VITE_WEB_AUTH=1`; anonymous web transfers work
   without it). The contract:
   ```
   POST /auth/wallet/challenge   { address: "T..." }
     200 { challengeId: uuid, message: string, expiresAt: ISO }   // TTL ≤ 5 min, one use
     message (exact, \n-separated, the client refuses anything else):
       <host> wants you to sign in with your TRON account:
       <address>
       (empty line)
       Sign in to Gasless. This is not a transaction and costs nothing.
       (empty line)
       URI: https://<host>
       Chain ID: 0x2b6653dc
       Nonce: <≥16 alphanumeric, CSPRNG>
       Issued At: <ISO>
       Expiration Time: <ISO, ≤ 15 min after Issued At>
   POST /auth/wallet/verify      { challengeId, address, signature }   // signature = signMessageV2(message)
     - load the challenge by id; reject if missing, used or expired; mark it used (atomic)
     - require TronWeb.Trx.verifyMessageV2(message, signature) == address == challenge.address
     - require <host> to be in the allow-list (web host, Mini App host)
     200 { token, expiresAt, userId }   // opaque random token (store only its hash), TTL 7 d
     401 { code: "BAD_SIGNATURE" | "CHALLENGE_EXPIRED" | "CHALLENGE_USED" }
   POST /auth/wallet/logout      Authorization: Wallet <token>  -> 204 (revoke)
   ```
   - `AuthMiddleware` also accepts `Authorization: Wallet <token>`.
     `req.user = { id: userId, address, source: 'wallet' }`.
   - The user row is keyed by address (`wallet:<address>`) and has no Telegram id.
     Linking it to a Telegram user is a later step.
   - Routes that need a Telegram user (referral, bot subscribe) answer 403 for wallet
     sessions.
6. **CORS.** CORS is open (`*`) today. For the web origin with `Authorization`,
   allow-list the web host. Do not reflect arbitrary origins with credentials.

## Tests
- `npm test` runs Vitest, 32 tests:
  - `verify.test.ts`: honest signature, WalletConnect wrappers, altered txID /
    raw_data_hex / raw_data / rebuilt tx, a signature over another tx, another account,
    0 or 2 signatures, expiring tx, wrong owner.
  - `signers.test.ts`: the adapter signer (copy passed to the wallet, refusal mapping,
    altered tx, timeout, Cancel, account switch, signMessage check). The mnemonic signer
    gives byte-identical output to the old `trx.sign` and keeps the owner check.
  - `transfer-flow.test.ts`: a fake wallet through `executeUsdtTransfer`. Checks the
    order (payment, then fee), the payload, refusal of the fee, an altered fee tx, a
    slow second approval (nothing sent), a relay timeout (indeterminate, not failed),
    the Telegram user route, and the in-app wallet with its old parameters.
  - `message.test.ts`: the web sign-in message (domain / address / nonce / expiry
    checks, smuggled text).
- `npm run test:e2e` runs Playwright on `dev:browser` (port 5198, HTTPS, `?web=1`).
  - A fake `window.tronLink` / `tronWeb` signs in Node with a throwaway key.
  - The test answers every network call (API and TronGrid).
  - Test 1: connect, home with badge, send 12.34 USDT. Checks the intercepted
    POST `/transfer`: two txs signed by the owner, recipient, amount, fee 4.2 TRX to the
    deposit address, about 15 min expiration, fee limit 40 TRX, no broadcast.
  - Test 2: the wallet refuses the fee. Nothing is POSTed, the screen shows
    WALLET_REJECTED, and the "Request 1 of 2" prompt is checked.

## Real-wallet checklist (must pass before release)
Use Shasta in DEV with a funded test account. Run every row in Telegram iOS, Telegram
Android, Telegram Desktop, and the plain web (mobile Safari and Chrome, desktop Chrome).

| Wallet | How it connects | Check |
| --- | --- | --- |
| TronLink extension (desktop Chrome) | injected | connect; sign 2/2; reject 1st; reject 2nd; lock the extension between signatures (expect NOT_CONNECTED); switch account between signatures (expect NOT_CONNECTED or WRONG_SIGNER) |
| TronLink app (iOS/Android) DApp browser | `tronlinkoutside://pull.activity?param=<json>` opens the page inside TronLink | the deep link opens from Telegram `openLink` (custom schemes may be blocked; then the "copy link" fallback); signing; the 60 s TronLink prompt timeout |
| TronLink app via WalletConnect | WalletConnect | is `tron_signTransaction` supported? |
| Trust Wallet | WalletConnect, `https://link.trustwallet.com/wc?uri=` | pairing from Telegram on iOS and Android; does Trust **broadcast** on sign? (it must not; if it does, the relay gets ALREADY_BROADCAST); return to Telegram |
| SafePal | WalletConnect, `https://link.safepal.io/wc?uri=` | same as Trust |
| Bitget Wallet | WalletConnect `https://bkcode.vip/wc?uri=` and DApp browser `https://bkcode.vip?action=dapp&url=` | both paths |
| TokenPocket | DApp browser `tpdapp://open?params=<json>` | injected `window.tokenpocket.tron`; also WalletConnect |
| OKX Wallet | DApp browser `okx://wallet/dapp/url?dappUrl=`; extension | injected `okxwallet.tronLink` |
| Ledger through TronLink | injected | signing a TriggerSmartContract with a 15 min expiration (blind signing must be on) |

For every wallet, also check:
- **Broadcast behaviour.** Record whether the wallet only signs or also broadcasts.
  Watch the explorer for the txID before the relay POST.
- **Expiration.** Confirm the wallet accepts a 15 min expiration and does not rewrite
  `expiration`, `ref_block_*` or `fee_limit`. A rewrite shows as WALLET_ALTERED_TX; in
  that case record which field changed.
- **Display.** The wallet must show the amount and recipient of the USDT call
  (`transfer(address,uint256)` decoded) and the TRX fee amount.
- **Message signing.** `signMessageV2` must work (needed only for web auth).
- **Session restore.** Reload with an active WalletConnect session: no new QR. When the
  wallet disconnects, the next send goes to reconnect.
- **Telegram return.** After signing in the wallet app, does the Mini App resume? Is
  the pending WalletConnect request still delivered?

## Risks and open points
- **Phishing look-alikes.**
  - A fake Gasless web page can ask the same wallet to sign a real USDT transfer to the
    attacker. Our "never asks for phrase / approvals" text helps, but the wallet screen
    is the real defence.
  - Publish the official web host and keep it in the Reown allow-list.
  - The sign-in message pins the domain, and the client refuses a challenge for another
    host.
- **Address spoofing.** The send form keeps the existing address checks. The confirm
  drawer and the wallet prompt both show the recipient, and the wallet's own screen
  is the one to trust. External wallets add no new address-poisoning surface.
- **Session hijack.**
  - The web token is a bearer token in localStorage. XSS means takeover of the
    session, but not of funds: every transfer still needs the wallet's signature.
  - Keep the TTL short and support revoke.
- **Wallet auto-broadcast.** If a wallet broadcasts the USDT tx without the fee, the
  user pays energy in TRX. Backend change 3 must handle this.
- **Telegram may block custom schemes** (`tronlinkoutside://`, `tpdapp://`, `okx://`)
  in `openLink`. Universal links (https) are the fallback, and so is "copy link".
- Inside Telegram there is no injected wallet. Only WalletConnect and the "open in
  wallet" links work there.
- **Bundle size.** The adapters and WalletConnect load lazily, and the eager vendor
  chunk did not grow. The WalletConnect chunk is ~1.2 MB (Reown AppKit) and loads only
  on the connect page.
- **Batch / exchange.** Exchange is wired through the signer (1 signature). Batch is
  hidden for connected wallets.
- **Address not proven at connect.** The address comes from the adapter or the
  WalletConnect peer. A rogue extension or peer could register an address it does not
  control; signing would then fail, but the user could deposit to it via Receive.
  Follow-up: require a `signMessage` proof (the sign-in message) before saving the
  wallet, for every wallet that supports it.
- `/connect-wallet?wallet=<kind>` starts the wallet's connect prompt right away (made
  for the DApp-browser links). It only shares an address, but a stranger's link can
  open the prompt. Follow-up: auto-connect only inside a wallet's DApp browser.
- Telegram users who have only connected wallets get no startup passcode, so balances
  and history are visible on an unlocked phone. Every transfer still needs the
  wallet's approval.
- Expiry checks use the device clock. A clock that runs more than ~13 min fast gives
  false `WALLET_TX_EXPIRING` errors.
- If Telegram init fails with empty initData inside Telegram, the app runs as the web
  app and the in-app wallets are not shown. Follow-up: detect the webview proxy and
  show the init-failed screen instead.
- After a relay 4xx, a connected wallet is not offered the "retry with the standard
  fee" direct send. Its USDT tx stays valid for 15 min, so a resend could pay twice.
- **One WalletConnect session at a time.** A second WalletConnect wallet replaces
  the first one's session. Reconnect (`?reconnect=<kind>&address=<T…>`) ends the old
  session and refuses an account other than the expected one.
- The confirm drawer always announces 2 prompts for a relay send. If the account
  already has enough energy, the flow takes the direct path and asks for 1. The
  in-progress prompt shows the real count.
- The direct USDT send for the in-app wallet now rounds the amount instead of
  flooring it (a 1-sun difference at most).
- `tronweb` is pinned to 6.0.3 (exact). The adapters bring 6.2.2 as types only.

## Changes after the merge (spec 015)
- **UI.** §6 now lives in spec 015:
  - the connect sheet and page (`ConnectMethods`);
  - the switcher with rename, reorder and remove + Undo;
  - `SigningSheet` instead of the confirm drawer for a connected wallet.
- **Locale strings.** These keys moved to `docs/specs/i18n/ui-own-wallet.json`
  (en/ru/uk):
  - all `ownWallet.*` keys.
  The coordinator merges them into `public/locales`. Unused prototype keys were dropped:
  `badge.connected`, `connect.never`, `sign.title_*`, `prompt.title` and others.
- **Active wallet after remove.** `removeWallet` used to move the active index down by
  one, even when the removed wallet was below the active one. It now keeps the same
  wallet active. When the active wallet itself is removed, its neighbour is selected.
- **Guards.**
  - `removeWallet` ignores an index outside the list.
  - `restoreWallet` (Undo) never adds a kind + address that is already in the list.
  - `moveWallet` keeps the active wallet by identity.
- **Order** is saved as `order` in `wallet-storage-connected`. The legacy key format
  is unchanged.
- **Undo caveat.** Undoing the removal of a connected wallet restores the list entry,
  not the session: removing it already called `disconnectWallet`. The next send shows
  the reconnect flow. For WalletConnect, that means a new pairing.
- **Send with a connected wallet.**
  - Cancel on the prompt keeps the user on the form, with a toast.
  - Other `WALLET_*` errors show in the sheet with Try again.
  - The relay call and the outcome handling are unchanged.
