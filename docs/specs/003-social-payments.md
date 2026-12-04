# 003: Social payments (payment requests, receipts, address book, @username, checks)
Status: draft (prototype on branch `proto/social-payments`, every flag off by default)
Backlog: UX-REVIEW plan items 7, 8, 9, 12; research-growth loops A, C, E and retention "address book" / "receipts"
Repos: gaslesswallet (this spec: overall design, UI, checks, pricing), gasless-server-prod
(`docs/specs/003-social-payments.md`: API, data model, privacy, rate limits)

## Problem
- Money reaches non-users only as a bare TRON address, so nothing in a transfer recruits the other
  side. Send to @username, checks and payment requests are the proven Telegram money loops
  (research-growth §2; Telegram Wallet copies all three).
- Repeat payments mean retyping or pasting addresses (UX-REVIEW Send [2]: "no recent recipients
  or address book"). Repeat transfers are the retention curve of a payments app.
- Proof of payment is a screenshot. A receipt card with a Tronscan link is also a free ad.
- Gasless can do something address-based wallets cannot: a fresh address with no TRX can still
  move USDT through the relay. That makes non-custodial claim links possible.

## Change
Five features, each behind its own build flag (`src/shared/config/flags.ts`, value `1`/`true`):

| Flag | Feature | Backend needed |
|---|---|---|
| `VITE_FF_PAYMENT_REQUESTS` | Request X USDT, share card or link, link prefills Send | yes |
| `VITE_FF_RECEIPTS` | "Share receipt" on the transfer result page | yes (falls back without) |
| `VITE_FF_ADDRESS_BOOK` | Recent recipients chips + saved labels on Send | no |
| `VITE_FF_SEND_TO_USERNAME` | Type `@username` on Send; invite if not found; opt-in toggle | yes |
| `VITE_FF_CHECKS` | Checks: create, share privately, claim, reclaim | no (uses `/transfer`) |

Backend flag: `SOCIAL_PAYMENTS_ENABLED=true` plus `TMA_DIRECT_LINK=https://t.me/<bot>/<app>`.
Frontend optional: `VITE_PUBLIC_APP_URL` (origin for check links; defaults to the app origin).

Telegram calls go through `src/shared/lib/telegram/**` only (`shareMessage`, `shareUrl`,
`openTelegramLink`, `requestWriteAccess`, `getStartParam`), so the SDK v3 migration
(`proto/sdk-v3-native`) changes one folder. SDK 1.x does not type the Bot API 8.0 method
`web_app_send_prepared_message` or the `prepared_message_sent/failed` events; the wrapper casts
them in one place (names per docs.telegram-mini-apps.com/platform/methods and /events).

### 1. Payment requests
- Entry: Home "Request" button and "Request a specific amount" in the Receive drawer.
- `/request`: amount + optional note (140 chars) → `POST /api/social/requests` → QR, link, copy and
  **Share to a chat**. With Telegram 8.0+ and a `preparedMessageId` it opens `shareMessage` (a bot
  card with a "Pay X USDT" button); otherwise `shareURL(link)`.
- Link: `t.me/<bot>/<app>?startapp=pay_<id>`. On launch, `useStartAction` (Home, after the
  passcode) fetches the request and opens Send with address and amount filled in, plus a banner
  "Payment request from {name}" and "Requests can be faked, check before you send".
- `start_param` parsing (`model/start-param.ts`): `pay_<10 base62>`, `claim`, anything else is the
  legacy referral id. Only the legacy form is passed to `createUser` as `referrerId` (before this
  change a `pay_` link would have been sent as a bogus referrer).

### 2. Receipts
- After a successful Send, the result page shows **Share receipt** (only for transfers sent in this
  session, never for exchanges). `POST /api/social/receipts {txid}`: the server rebuilds amount,
  from and to **from the chain**, so the card cannot show a fake amount. One retry after 3 s
  (fresh txs may not be indexed). If the backend fails, a plain Tronscan link is shared.

### 3. Recent recipients / address book
- Client only. Saved labels live in Telegram CloudStorage key `address_book_v1` (max 30 entries,
  labels ≤24 chars, about 3 KB of the 4 KB value limit). Labelled entries are never evicted first.
- Chips above the address field merge saved entries with outgoing USDT history from TronGrid
  (last 50 txs), newest first, 6 max. Zero-amount history rows are ignored: a zero-value
  `transferFrom` ("address poisoning") looks like an outgoing tx to a look-alike address. Chips show
  8+6 address characters. A successful send updates `lastUsedAt` (and the @username if
  it came from a lookup). "Save as contact" appears under any valid address.

### 4. Send to @username
- Typing `@name` (4–32 chars) in the Send address field looks it up after a 600 ms pause
  (`GET /api/social/directory/lookup/:name`). Found: "@name · address" with a **Use** button; the
  field changes only on that tap (a pause at `@alice` while typing `@alice_smith` must not fill in
  @alice), then "Sending to @name" is shown. Not found (same 404 for "not on Gasless" and "not findable"):
  **Invite @name** requests bot write access (`web_app_request_write_access`, needed for the
  "your friend joined" message), creates the invite and shares the inviter's referral link.
- Opt-in: Settings → **Find me by username** (off by default) first requests bot write access (the
  backend verifies each lookup with `getChat`, which fails for users who never started the bot),
  then publishes this wallet's address for the initData username. The copy says plainly that anyone who knows the username sees the address.
- Home banner when someone invited me: "Alice wants to send you USDT. Turn on find by username".
- The sender is notified by the bot when the invitee turns findable. No custody: the sender sends
  only after the friend publishes an address.

### 5. Checks (non-custodial claim links)
Design ("linkdrop"):
1. Sender enters an amount, reads four warnings, ticks "anyone with the link can take this money",
   enters the passcode.
2. App generates a one-time TRON keypair. The key is AES-encrypted with the passcode and saved to
   CloudStorage (`chk_<address>`) **before any money moves**.
3. App sends TRX to the check address: `(relay fee for an empty recipient + 0.7 TRX bandwidth) × 1.25`,
   computed in integer sun (`checks/model/cost.ts`). This activates the account (network burns
   ~1.1 TRX from the sender) and prepays the claim fee with a margin for fee increases. The app
   waits until the account exists on chain before step 4.
4. App sends the USDT to the check address through the normal relay (`useTrc20Transfer`).
   The key save in step 2 is verified by reading it back; if CloudStorage fails, nothing moves.
5. Link: `https://<app-origin>/claim.html#k=<64 hex key>`. Shared with
   `shareURL` (client side) or copied/QR. Never through `savePreparedInlineMessage`: that would
   send the key to our server.
- Claim: the friend opens the link → `claim.html` (second Vite HTML entry; the "Open Gasless" link
  is `VITE_APP_SHARE_LINK` baked in at build time, never read from the URL; no scripts from
  elsewhere, no network calls) explains the steps, copies the link and opens `t.me/<bot>/<app>?startapp=claim`
  → `/claim` screen → paste or scan → app derives the address, shows the on-chain balance →
  **Claim to my wallet** signs, with the check key, a USDT transfer of the whole balance to the
  claimer plus the TRX fee tx, and posts both to `/api/transfer`. The claimer needs no TRX.
- Reclaim: "Your checks" lists the sender's checks with live on-chain status; **Reclaim** sweeps
  the check back to the sender's wallet with the same code path. Re-share decrypts and re-shares.

Why the key is in the fragment and not in `startapp`: `start_param` is part of initData, which the
app sends to our backend in every `Authorization` header, and `tgWebAppStartParam` is in the Mini
App URL query (docs.telegram-mini-apps.com/platform/start-parameter). Browsers never send the URL
fragment to a server. The cost is one extra step (copy, open, paste) for the claimer.

## Out of scope
- Custodial escrow, sending to a username that has not published an address, auto-refund timers.
- Inline mode (`@bot 20 usdt`), guest mode, `shareToStory`, request "paid" tracking.
- Fee logic changes (see pricing below).
- Translations beyond en/ru/uk; analytics events (add with the PostHog funnel).

## Pricing for empty recipients (spec only, no fee logic change)
On chain, a USDT transfer to an address with zero USDT needs about twice the energy. Today Send
shows the higher fee (`FEE_MAPPING` second value, about 7 TRX) only after the address is typed.
Every check creation pays it twice (funding the empty check address, and the worst-case claim).
Options:
1. **Flat price** for every send (GasFree-style ~1.5 USDT equivalent). Simple and predictable;
   overcharges normal sends, and Gasless absorbs the loss on empty recipients. Needs margin data
   (share of sends to empty recipients from `Transaction.energyCost`).
2. **Shown range** "fee 3.5–7 TRX, the higher fee applies when the recipient has never held USDT",
   shown on Send before the address and next to the recipient once known. No revenue change, the
   cheapest to ship; matches UX-REVIEW Send [3].
3. **Subsidise the first send to a new user** when it comes through a referral, invite, request or
   check: charge the base fee, book the difference against the referral budget (the referrer's
   10% already pays for acquisition). Strongest growth effect; needs a backend "sponsored" flag on
   the intent and abuse limits (one per new recipient, per sender per day).
Recommendation: ship 2 now; test 3 for invites and checks once the funnel is measured.

## Risks and rollout
- **Checks: the link is money.** Anyone who sees it first can take the USDT: forwarding, group
  chats, screenshots, clipboard managers, Telegram's own cloud chats (non-secret chats are stored
  server side). Mitigations: four warnings and a required checkbox, "Send privately" wording,
  landing page warning, sender can reclaim any time. Not mitigated: a race between the sender's
  reclaim and the recipient's claim (whoever is first wins; it is the sender's own key).
- **Checks: loss of key.** The key exists only in the link and in the sender's CloudStorage,
  encrypted with the 6-digit passcode (same weakness as the mnemonic, BACKLOG S1). If both are
  lost, the funds are lost. CloudStorage write failure is logged but not surfaced (prototype).
- **Checks: phishing.** "Claim your USDT" pages that ask for a seed phrase. The landing page says
  Gasless never asks to verify a wallet; the real flow never asks for a seed or passcode to claim.
- **Checks: partial creation.** If step 4 fails, the check holds only TRX and is marked
  `fund_failed`. Reclaim also sweeps a TRX-only check (minus 0.3 TRX kept for bandwidth), so the
  prepaid TRX and post-claim leftovers are recoverable by the sender.
- **Checks: sign-out.** Sign-out keeps `chk_*` CloudStorage keys (check keys are random, not
  derived from the mnemonic). They stay encrypted with the old passcode; after re-import with a
  different passcode they cannot be decrypted. Deriving check keys from the mnemonic (HD index) is
  the proper fix before shipping.
- **Checks: expiry.** No expiry: a check stays claimable until reclaimed. A "reclaim reminder" bot
  message after 7 days is a follow-up.
- **Checks: cost.** About 2× empty-recipient fee + 2.5 TRX per check, paid by the sender in TRX.
  Shown before creation. Pricing option 3 would make checks much cheaper.
- **Deep links and the passcode.** `startapp` actions run only after the startup passcode is
  entered; payment-request prefills expire after 60 s so a late response never fills a later Send.
- **Requests: phishing.** A request can carry any note. Send shows the full address and the
  requester name from our DB, plus the "requests can be faked" line.
- **Privacy (@username).** Opt-in, revocable, same 404 for both cases, rate-limited lookups
  (backend spec). Publishing links an identity to on-chain history; the copy says so.
- **Prepared messages expire** (lifetime unverified, reportedly ~24 h); the app creates and shares
  in one go and falls back to `shareURL`.
- **Telegram policy:** promoting non-TON assets in shared cards is the same open question as the
  app itself (UX-REVIEW strategic finding 1).
- Also fixed on this branch (separate commit, independent of flags): `amount * 1e6` was signed as a
  fractional uint256 for amounts like 1.005 USDT, so TronWeb threw before broadcast.
- Rollout: backend migration + flag off → set `TMA_DIRECT_LINK`, enable on the dev bot → frontend
  flags on a dev build: address book and receipts first (low risk), then requests and @username,
  checks last and only after an end-to-end mainnet test with small amounts.

## Verification
- `tsc` and `eslint` clean; helper smoke test (start-param parsing, username parsing, check link
  build/parse round trip, address book merge/trim) run via esbuild; no unit test runner exists in
  this repo yet.
- Browser mode (`vite --mode browser`) with mocked `/api/social/*` via Playwright: screenshots of
  Home actions, request form and created state, Send prefilled from `pay_` link, recent chips,
  @username found/not found, Settings opt-in, checks page, claim preview, receipt button.
- Before enabling checks: on mainnet with 1 USDT, create → claim from a second account → verify on
  Tronscan; create → reclaim; failed funding path (sender with too little TRX).
- Metrics: share → open rate of `pay_` links, requests paid, invites → findable, checks created /
  claimed / reclaimed, recent-chip tap rate on Send.
