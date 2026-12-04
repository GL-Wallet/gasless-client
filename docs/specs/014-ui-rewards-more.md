# 014: Rewards, More, Activity and Payroll redesign (TGUI, Walt north star)
Status: built on branch `ui/rewards-more` (from `feat/tgui` e78964f). Not pushed.
Repos: gaslesswallet
Refs: `docs/design/references/walt/` (tg-wallet-flows.md, gap-analysis #9 #13,
frames ref-26/27 Rewards, ref-34/35 Activity, ref-38/42/43 More),
`docs/design/references/dribbble-tg-wallet/` (Activity rows with contact identity).
Quality gate: `docs/design/UI-SCORE.md` (≥90/100 per screen and variant). Scores: `docs/design/scores/`.

## Scope
1. Rewards tab (`/referral`)
2. More tab (`/app-settings`): Settings folded in
3. Activity tab (`/activity`)
4. Payroll / batch: list (`/batch`), create (`/prepare-batch`), review and sign (`/create-batch`), detail (`/batch/:id`)

Batch logic, stores and money semantics are unchanged. `Batch.stores/store.ts` is not edited.
Every number on the review screen is the same expression as before (total, balance,
`totalEstimatedFee`, `txs × 0.35` reserve, total fee).

## Rewards
- Title states the real offer: "Get 10% of your friends' fees". The backend pays
  `REFERRAL_REWARD_DEFAULT` (10) % of the transfer fee or energy cost, in TRX
  (`sendTrx`). `REFERRAL_PERCENT` in `features/referral/model/constants.ts` must follow it.
- Filled "Share link" (`shareURL` wrapper, `?startapp=<userId>`) + bezeled copy icon
  (aria-label "Copy invite link", success haptic + toast).
- Stats card: Invited, Earned, To claim. There is no total-earned endpoint: Earned is
  the sum of `totalReward` (or `totalPartnerReward` for partners) over the referral list,
  up to 100 rows. Over 100 friends the value shows "≥". "Pending" in the brief maps to
  "To claim" (unclaimed reward).
- Claim: bezeled "Claim 14.2 TRX" when `toClaim ≥ minClaim > 0`, else the hint
  "You can claim from 10 TRX". Same claim call as before, plus haptics and an
  invalidate of `['referral','earned']`.
- How it works (3-step Timeline), Friends list (avatar, @username, all-time, to claim,
  Show more), More rewards slots (flag-gated "Soon" rows: Fee credits `v2Fees`,
  Promo code `promoCodes`), FAQ (3 sheets), terms link.
- Cashback: not shown. Batch "cashback" is an internal fee refund with no client API.
  Add a section when the server exposes one.
- Open question for the owner: the share text keeps the old claim
  ("reduces gas fees by up to 50%", key `referral.shareText`). Confirm or replace.

## More
Grouped TGUI sections with 30 px coloured tiles (`ds-tile-*` tokens) and values on the right.
- Wallet: Wallets (current name) opens a sheet: switch, rename, create, import.
  Notifications On/Off opens a sheet (enable via `useNotificationsPrompt`).
  Find me by username: "Soon" row when `socialPayments` is on (integration slot for ui/send).
- Security: Passcode & biometrics (On/Off) sheet: biometrics switch (old handler),
  Change passcode. Back up recovery phrase / private key (authenticate redirect, as before).
- Preferences: Language (sheet), Currency "USD" (static, only one), Appearance
  "Same as Telegram" (static: the app follows the Telegram theme, no toggle by design).
- Business: Payroll and batch transfers; Payment links "Soon" when `paymentLinks` is on.
- Support: Contact support, FAQ, News. About: Terms, Privacy, version.
  A link row is hidden when its env URL is empty (never a dead row).
- Remove wallet with confirm modal is kept.

## Activity
- Filter chips All · Sent · Received · Exchange · Batch (`aria-pressed`, 44 px, scroll sideways).
- Grouped by day (Today, Yesterday, weekday + date). Rows: identity avatar,
  contact name or short address, "Sent to: …" / "From: …" when a contact is known,
  signed amount (received in success colour) and time.
- Row opens the transaction detail sheet (hero amount, status Timeline, network, sender/receiver and hash with copy,
  View in explorer = Tronscan, Share).
- "Show older" load-more, skeleton in the final row shape, empty state with
  illustration + "Receive USDT", filtered-empty state, ErrorPlaceholder.
- Batch filter lists batches with the shared `BatchRow`.
- Data hooks `useActivity` / `useExchangeAddress` unchanged.

## Payroll / batch
- List: title "Payroll", lead line, Section of `BatchRow` (layers tile, total as title, "8 transfers ·
  status word + icon" subtitle, chevron), skeleton, empty Placeholder. MainButton "New batch transfer".
- Create: info status "USDT on TRON only", TGUI Textarea, live Check section
  (ready count, lines to fix, range, total), "See the format" sheet, MainButton
  "Review N transfers" (enabled in range). Same parse and navigation state.
- Review: hero amount, summary Section with the fee policy footer, recipients
  (5 then "Show all"), MainButton "Send 193 USDT". The MainButton hides while the
  sign sheet is open. Sign sheet: "Sign the batch?" with amount and count,
  "Sign and send" / "Cancel" (resolve/reject unchanged).
- Detail: status pill, total, "6 sent · 1 waiting · 1 failed", filter chips with counts,
  transfer list. Retry moved from a nested list button to the MainButton
  "Retry failed transfers" (same `UPDATE_BATCH/:id` target).

## Shared files (additive edits only)
| File | Change |
|---|---|
| `src/app/_styles/tokens.css` | `--ds-tile-{red,orange,yellow,green,teal,blue,indigo,purple,gray}` light + dark |
| `tailwind.config.js` | `ds.tile.*` colours |
| `src/shared/config/flags.ts` | `promoCodes` flag (`VITE_FLAG_PROMO_CODES`) |
| `src/shared/lib/telegram/index.ts` | export `openExternalLink` |
| `src/features/notifications/model/useNotificationsPrompt.ts` | return also `isOn`, `canEnable` |
| new `src/shared/lib/telegram/links.ts` | `openExternalLink(url)`: t.me via `openTelegramLink`, else `openLink`, fallback `window.open` |
| new `src/shared/config/links.ts` | `LINKS` from env |
| new `src/shared/ui/illustration.tsx` | `<Illustration name=…/>` slot (placeholder glyph until art lands) |
| new `src/shared/ui/filter-chips.tsx` | toggle chip row (Activity, batch detail) |
| new `src/shared/lib/contacts/index.tsx` | `ContactResolverProvider` / `useContactResolver`, `shortAddress` (4…4) |
| new `src/shared/ui/icon-tile.tsx` | `IconTile`: TGUI IconContainer, 30 px coloured square (More, Rewards, Payroll) |
| new `src/shared/ui/error-placeholder.tsx` | `ErrorPlaceholder`: TGUI Placeholder + filled "Try again" + support id, for failed loads |

## TGUI-first (docs/design/TGUI-FIRST.md)
- More: Telegram Settings Sections, `IconTile` squares, TGUI `Switch` for biometrics and notifications, `Caption` footers, `LargeTitle`.
- Rewards: hero `Title`/`Text`, stats as `Cell`s with tiles, claim as TGUI `Banner` with a 44 pt bezeled `Button`, "How it works" as `Timeline`.
- Activity: `LargeTitle`, `Chip` filters, detail = hero + `Section` with `Timeline` (sent, confirmed/failed) + copy `Cell`s + `ButtonCell`s.
- Payroll: `Steps` (1 Recipients, 2 Review and sign, 3 Sending) + `Cell`s; review flags "Not enough USDT" (display only) and shows the network.
- Loading uses TGUI `Skeleton`; typography uses TGUI `LargeTitle/Title/Text/Subheadline/Caption`.
- Failed loads use `ErrorPlaceholder`; failed actions (claim, sign) keep `ErrorState`.

## Integration points
- Address book (ui/send): wrap the app in `<ContactResolverProvider value={address => ({ name, avatarUrl }) | undefined}>`.
  Activity rows then show the contact name, avatar and "Sent to: K2…12gR".
- Username: the "Find me by username" row in More is the slot; it shows "Soon" today.
- Illustrations: replace the placeholder in `illustration.tsx` per `name`
  (rewards-gift, rewards-friends, rewards-more, activity-empty, activity-filtered-empty, payroll-empty).

## Env
`VITE_SUPPORT_URL`, `VITE_FAQ_URL`, `VITE_NEWS_URL`, `VITE_TERMS_URL`, `VITE_PRIVACY_URL`,
`VITE_REFERRAL_TERMS_URL` (falls back to terms), `VITE_FLAG_PROMO_CODES`,
existing `VITE_APP_SHARE_LINK`, `VITE_FLAG_V2_FEES`, `VITE_FLAG_PAYMENT_LINKS`, `VITE_FLAG_SOCIAL_PAYMENTS`.

## i18n
All new keys with en/ru/uk (plural forms `_one/_few/_many/_other`) are in
`docs/specs/i18n/ui-rewards-more.json`. `public/locales` is not edited; code passes English defaults.

## Heuristic scores (ux-heuristics, 0-10)
<!-- SCORES -->

## UI-SCORE gate (≥90)
<!-- GATE -->
