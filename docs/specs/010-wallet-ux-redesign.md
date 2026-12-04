# 010: Wallet-grade layout, flows and feature IA
Status: in progress (branch `feat/tgui`: foundation, Wallet tab, Activity, Receive, hubs, Exchange built)
Number: 010. Early commits and code comments call this spec "006"; 006 is the real-Telegram dev spec.
Backlog: UX-REVIEW; Telegram Wallet gap analysis top 15 (`docs/design/references/walt/gap-analysis.md`)
Repos: gaslesswallet
Builds on: [005 design system](005-design-system.md) (TGUI, tokens, motion). Skill: `.claude/skills/gasless-ui/`.

## Problem
The app grew screen by screen: a home with every link on it, a receive sheet with the QR first,
a send form that opens on the address, history behind an asset page, settings behind a gear.
Users ask support where their money is, send without TRX for the fee, and never back up the seed.
The owner's direction (2026-12-04): design from the user's jobs and Walt-grade practice, not from
the existing screens. Merge, split, drop or reorder screens freely.

## What stays fixed
Money logic, signing (`src/kernel/`), outcome semantics (submitted / unknown / failed; confirmed
from the chain), sprint1 safety (seed hidden until tapped, PIN, honest fee in TRX), and working
deep links (`/transactions/:token`, `/wallet-creation-success?source=`, `/referral`, `/batch/:id`,
`startapp` params). UI code talks to money code through hooks and adapters only, so the
social-payments, own-wallet and v2 branches merge without touching screens.

## Navigation: bottom tab bar
Job: "get back to my money, my history, my rewards, my settings from anywhere at the root".
- Four tabs: **Wallet** (`/`), **Activity** (`/activity`, new), **Rewards** (`/referral`),
  **More** (`/app-settings`). The URLs did not change, so old links still work.
- Floating pill above the safe area, icon + label, 56 px tall targets, theme tokens only
  (`src/widgets/tab-bar`).
- Only the four root pages render it, so onboarding, passcode and every flow screen (send,
  exchange, receive, PIN, seed, result, batch) never show it. It also hides while Telegram's
  MainButton or SecondaryButton is visible (`useBottomButtonsVisible`), so it never sits on the
  native bottom bar.
- Telegram BackButton: hidden on tab roots, shown on pushed screens (`MiniAppConfig`).
- Switching is instant (no transition) with a selection haptic. Each tab keeps its scroll
  position; tapping the active tab scrolls to the top.
- Playwright check (`slice1.mjs`): the bar is visible on the four roots and hidden on
  `/wallet-transfer`, `/wallet-exchange`, `/prepare-batch`, `/transactions/USDT`, the result page,
  `/batch` and Receive.

## Screens: job → new design

### Wallet tab (Home) — built (feat/tgui), owner's Walt layout
Job: "how much do I have, and what do I do next?"
Target: `docs/design/references/walt/home-target-owner.png` (owner decision, 2026-12-04). It
replaces the earlier Dribbble-based hero/tiles/scan/quick-send/grid layout, which is removed.
Built TGUI-first (`docs/design/TGUI-FIRST.md`).
- No wallet pill above the balance (owner decision, 2026-12-04). The label above the balance
  is the switcher: one wallet shows "Total Balance"; two or more show the active wallet's name
  with a chevron, and a tap opens the Wallets sheet. Slot: `WalletHome`'s `balanceLabel`.
  ui/own-wallet replaces the interim `widgets/home/WalletLabel` sheet with `WalletLabelPicker`
  {wallets, activeId, onSelect}.
- The label (Subheadline), the big balance: grey "$", heavy digits, tap to hide (TGUI
  Spoiler, `ui.hideBalance`, also hides card and history amounts). A small accent "+" next to it
  opens the Receive hub. No card or hero box. First launch: skeleton; later: stored balance and
  "Updating…".
- Three round actions **Send · Exchange · Receive** (TGUI InlineButtons, accent circle, link
  label). Send and Receive open the method hubs (TGUI Modal); Exchange opens the Exchange screen.
- Notices only when they need the user: the TRX notice (TGUI Banner; only while the fee is in
  TRX; opens Exchange preset USDT → TRX) and the setup card (one card: ring, next step, tap
  starts it).
- Cards (TGUI List + one Section/Cell each, 48 px Avatar, radius 16, 8 px gaps): one feature
  card first, then **Dollars** (USDT) and **TRON** with the amount and the $ value. Feature card
  is data-driven: "Connect your wallet · TronLink, OKX and more" when flag `ownWallet` is on
  (links to `/connect-wallet`, which ui/own-wallet registers), else "Invite friends · Get 10% of
  their fees" (Rewards). An empty wallet (0 USDT, 0 TRX) shows "Receive your first USDT" instead,
  hides the TRX card and hides the empty history sheet.
- "Transaction history" sheet: 5 rows, 48 px Avatar (exchange rows: exchange icon), date,
  green "+X USDT / Received" or neutral "−X USDT / Sent", "See all" opens Activity. Contact names
  replace the short address once the address book from ui/send lands. Avatars show the
  direction (received, sent, exchange), not letters from the address. The sheet runs to the
  screen bottom behind the tab bar; its bottom padding is the tab bar height plus the safe area,
  so the last row and "See all" stay above the tab bar. Asset detail and Activity group rows
  under day headers (Today, Yesterday, December 2) with times in rows.

### Activity tab — slice 1, built
Job: "what happened with my money?"
One list for USDT and TRX, newest first, paged on both TronGrid streams. Filter chips: All, Sent,
Received, Exchange (counterparty is the exchange address from `/config/address`), Batch (the
batch list with status, "New batch transfer"). Every row opens the transaction detail Modal.
Asset pages keep the per-token history.

### Method hubs — built
Every Wallet action opens a hub (TGUI Modal) or a single flow.
- Receive hub: "Crypto on TRON" (USDT on TRON, TRX → the address page with the token preset),
  "Other ways" (from an exchange or another wallet → Receive with numbered withdrawal tips;
  behind `socialPayments`: request an amount, claim a check, as "Soon" rows).
- Send hub: recent recipient chips, "A TRON address" (fee subtitle only while the fee is in TRX),
  "Batch transfer / payroll"; behind `socialPayments`: @username, check.
- The tab bar steps aside while any sheet is open.

### Exchange — built
Job: "turn one token into another at a fair, known price". General action, not "Get TRX".
"You pay" card (34 px amount, balance, Max, `,` accepted) and "You get" card (live estimate),
token pills, direction button between them. `DIRECTIONS` lists supported pairs (USDT → TRX
today); a second pair makes the button swap. `exchangePath({ from, to })` presets a pair (used
only on the TRX fee path). Quote: rate, service fee, minimum, network fee (included). Errors
inline on blur, Continue disabled until the quote loads, ErrorState with Retry. Confirm sheet:
pay/get, rate, fee, receiving wallet with full address, rate note; MainButton
"Exchange 50.5 USDT" with the relabel cooldown. `useExchange` (passcode, signing, outcome) is
unchanged. With `v2Fees` on (fee in USDT) the app shows no TRX prompts (`feeIsInTrx()`).

### Asset detail — built
Coin, balance in USD and token, Send · Receive · Exchange (one Exchange for every asset; TRX no
longer gets "Buy"), per-token history sheet.

### Receive — slice 1, built
Job: "get money into this wallet without losing it".
A page with a USDT | TRX switch; coin with a TRON badge; "Your USDT address"; the warning in bold
("Send only **USDT** on the **TRON network (TRC-20)**…"); the full address in a card with
**Copy address** as the one primary button (success haptic + bottom toast "Address copied") and a
QR toggle that expands the card; facts (Network, Arrives in, Fee to receive); "Important to know"
(tokens and networks, check the characters, sending later costs TRX); notifications card; Share.
No MainButton here: the in-card Copy is the primary action. After wallet setup it also offers
"Go to wallet".

### More tab (Settings) — slice 1 partly, slice 3 for the rest
Job: "change how the app works, find the tools".
Owned by ui/rewards-more from e78964f. Built here: Tools (Batch transfers), General, Security,
destructive "Remove wallet" with confirm.
Slice 3: values in `after` (Language "English"), Notifications row, Support (contact, FAQ, news),
Legal (Terms, Privacy), "Find me by username" (feature 4), Payment links (feature 8).

### Rewards tab — ui/rewards-more
Job: "what do I get for inviting friends, and how do I claim it?"
Hero with the concrete reward, Share (filled) + copy link, numbered "How it works", claim card,
invited list, "Questions" Modals, Terms line. Today it is the old referral page with the tab bar.

### Send — ui/send
Job: "send the right amount to the right address, and know the fee before I commit".
Amount first: USDT | TRX switch, big amount on the shared keypad, "≈ $" line, Max; inline "Not
enough USDT" + Receive link; recipient after the amount (paste, QR, recent recipients); fee row
always a number in TRX ("3.6 TRX (about $1)") before Continue; "Not enough TRX for the fee" + Get
TRX. Native MainButton "Continue" → confirm → "Send 120 USDT". The form UI stays separate from the
signing hooks (own-wallet branch touches signing).

### Result — ui/send
Job: "did it work, and what exactly happened?"
Built in 005: Sending… → Sent only on chain confirmation; failed and unknown templates. Slice 3
adds the details Section (amount, recipient, network fee in TRX from the chain, status) and the
Add to Home Screen card after the first success.

### Setup checklist page — ui/rewards-more
The Home card opens a page with the ring, done steps (Wallet created, Passcode set) and open
steps; notifications opt-in becomes a step (feature 9).

### Onboarding — ui/onboarding
Welcome hero (full-bleed brand colour, USDT/TRX coins, one value line, white pill "Get started",
legal line) → Create, Import (and Connect, feature 6) → passcode intro (illustration, why) →
passcode keypad (shared keypad component) → biometry opt-in ("Turn on" / "Maybe later") → seed
backup (hidden until tapped, no copy, confirm "word #N"; "back up later" only because the setup
card then nags first) → first deposit (Receive) → "Open in one tap" (addToHomeScreen) after the
first value. Illustrations: placeholder slots ready for Lottie, our own art, no Walt or Telegram
characters. Recovery copy: the seed phrase, never email.

## Feature IA in the new UI
New features slot into these screens. Each lands as a later slice when its branch merges, behind
a flag in `src/shared/config/flags.ts` (added when the first one lands).
| # | Feature (branch) | Where it lives |
|---|---|---|
| 1 | Payment request (proto/social-payments) | Wallet action "Request" (5th action or under Receive); Receive → "Request a specific amount"; request card with QR, link, Share to chat |
| 2 | Receipt share (proto/social-payments) | Result page "Share receipt", card built from chain data |
| 3 | Recent recipients / address book (proto/social-payments) | Send recipient step: chips + contacts list; "Save as contact" on the result page |
| 4 | Send to @username (proto/social-payments) | Send recipient step accepts @name, shows "Use @name" confirmation and an Invite flow; More → "Find me by username" toggle with a privacy note |
| 5 | Checks / claim links (proto/social-payments) | More → Tools → "Create check" (warnings, checkbox, PIN); "Your checks" list (status, reclaim, re-share); claim screen from a deep link |
| 6 | Connect own wallet (proto/own-wallet) | Onboarding "Connect wallet" next to Create/Import; wallet switcher sheet with wallet types and a badge; signing sheet ("You will sign 2 transactions"), wallet-changed, refused and timeout states |
| 7 | Fee in USDT, credits (feat/v2-api) | Send fee row with a TRX / USDT fee choice; "Fee credit" chip on Wallet; result status timeline (Built, Fee sent, Sent, Confirmed) |
| 8 | Payment links `/pay/<id>`, web `/send` | Later web surface; reserve More → Tools → "Payment links" |
| 9 | Notifications prompt (sprint1) | A step in the setup card; More → Notifications |
| 10 | Batch / payroll | Wallet action "Batch", Activity → Batch filter, More → Tools; re-skin the batch flow later |

## Motion (from the Walt recording, applied in slice 1)
Push/pop: 160 ms crossfade (`DURATION.swap`); the only slide is Home → asset detail (260 ms,
shared coin icon). Tabs: instant. Exits: `DURATION.exit` 170 ms ease-in. `SPRING.layout` 500/45
(QR card expand). No list stagger on money lists. Skeleton: static bars, opacity pulse after 600 ms.
Toast: bottom pill, 2.5 s.

## Slices and owners (from e78964f)
- feat/tgui: foundation (tokens, motion, components, tab bar, hubs), Wallet tab, asset detail,
  Exchange, Receive, Activity.
- ui/onboarding, ui/send, ui/rewards-more, ui/own-wallet (incl. wallet switcher), ui/social.
Screenshots: `/private/tmp/claude-501/s/527726672971/scratchpad/tgui-foundation/slice1/`.

## Shared-file changes after e78964f (additive, for clean merges)
- `src/shared/constants/routes.ts`: `exchangePath({ from, to })`.
- `src/shared/config/flags.ts`: `feeIsInTrx()`; flag `scheduledPayments`.
- `src/shared/ui/illustration.tsx` (new): `Illustration`, slot `hero-emblem` (unused on Home
  since the Walt layout; kept for onboarding and empty states).
- `src/shared/ui/round-action.tsx`: now TGUI `InlineButtons.Item`; new `size` prop and
  `RoundActions` row. No longer forwards a ref (no caller used it).
- `src/shared/ui/card-section.ts` (new): `CARD_SECTION` classes (TGUI Section as a Walt card).
- `src/shared/ui/modal-header.tsx`: on Android the title goes in TGUI's `before` slot (TGUI drops
  header text there); fixes the missing dialog title.
- `src/widgets/tab-bar/TabBar.tsx`: items are TGUI `Tabbar.Item`.
- `vite.config.ts`, `tsconfig*.json`: `@/shared/lib/analytics` resolves to
  `src/shared/lib/product-events` (renamed so no module URL contains "analytics"); build chunks
  `ph` and `tga`. `src/app/_providers/AnalyticsBridge.tsx` renamed to `EventsBridge.tsx`.
- `package.json`: script `test:node`. `scripts/check-analytics-blocked.mjs` (new).
- `src/app/_styles/globals.css`: tab bar solid under reduced transparency uses `--ds-surface`;
  appended TGUI overrides: Android Section rounding and hint-colour header, Android Cell spacing
  (16 px gap and padding), modal scrim `rgb(0 0 0 / 0.4)`, SegmentedControl selected pill on
  `--ds-surface`.
- `src/widgets/tab-bar/TabBar.tsx`: bottom fade (`data-tabbar`), one pill per active tab (TGUI's
  inner pill cleared).
- `src/kernel/auth/ui/PasscodePad.tsx`: markup only, requested by the coordinator (ui:score):
  keys are `<button type="button">` with labels for delete and biometrics, and the dots have a
  progress label. Passcode logic is unchanged. `e2e/helpers.ts` selects `> button`.
- `src/shared/lib/telegram/bottom-buttons.ts`: relabel guard 700 ms -> 400 ms (a Sign tap right
  after the confirm sheet opened was ignored).
- `src/app/main.tsx`: `@/shared/lib/analytics` loads with a dynamic import after first render.
- `src/features/wallet-actions/transfer/ui/TrxPurchaseLink.tsx`: preset link, hidden with v2 fees.
- i18n: new keys only in `docs/specs/i18n/tgui-foundation.json`.

## Risks
- `/config/address` is the exchange address; if the backend changes it, old exchanges show as
  plain transfers in Activity (labels only, no money impact).
- The merged Activity list holds back rows older than a stream's last loaded page so "Show more"
  never inserts rows above shown ones; a stream with sparse history may need two taps.
- Hide balance is device-wide (localStorage), not synced across devices.

## Verification
tsc, eslint (0 errors), build. Playwright light and dark: `slice1.mjs` (tab bar visibility on
4 roots and 7 flow screens, scroll memory, hide balance, Updating…, Receive QR and copy toast,
empty and low-TRX Home), `hubs.mjs` (hubs, chip prefill, exchange tips, flags on),
`exchange.mjs` (preset, min error, quote, confirm, asset), `home2.mjs` (hero collapse, tiles,
Quick send, grid). `parseScan` checked on 8 inputs (address, padded, tron: URI with and without a
valid amount, two payment link forms, text, EVM address).

## Proof of work
UX heuristics (ux-heuristics skill, 0–10, after fixes): Wallet 9, Activity 9, Receive 9,
hubs 9, Exchange 9, tab bar 9.
- ux-heuristics: biometrics step shown on devices without it (fixed: only when available);
  Wallet had no path to Batch after the gear went (fixed: Send hub and More → Tools).
- impeccable audit: "Important to know" as three divided rows read as actions (now one list
  card); hub subtitles wrapped to three lines (shortened); nested card inside the history sheet
  (fixed); exchange direction circle painted over the confirm sheet (stacking fixed).
- design-motion-principles (Jakub primary, Emil secondary): QR expand ignored reduced motion
  (fixed); press scale 0.92 read as a squash (0.95); page crossfade 160 ms and instant tabs pass
  the frequency gate; no stagger on money lists.
- apple-design: springs press 700/45 (ζ≈0.85) and layout 500/45 (ζ≈1.0) are right; pop 500/22
  (ζ≈0.49) stays only on the confirmed result check; translucent tab bar now has a solid
  reduced-transparency fallback (the owner's Mac has the setting on: it showed a black pill);
  sheets are vaul (velocity hand-off and rubber-band built in).
