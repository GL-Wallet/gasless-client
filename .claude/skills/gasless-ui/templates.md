# Screen templates

Every screen: page background `bg-ds-bg` (MainLayout already sets it and the safe-area padding,
16 px sides), Telegram native header, no in-app back arrow (Telegram BackButton). Light and dark
must both match the references.

## Navigation: tab bar (spec 010)
Four tabs: Wallet `/`, Activity `/activity`, Rewards `/referral`, More `/app-settings`. Only these
pages render `<TabBar />`. No Telegram BackButton on tab roots. Flow screens never show the bar.

## Wallet tab (code `src/pages/(app)/HomePage.tsx` + `WalletHome.tsx`)
1. Wallet switcher chip centred (44 px tall). No settings gear (More is a tab).
2. `HomeHero`: `<Illustration name="hero-emblem"/>` behind the balance; scroll-linked collapse
   (emblem y/scale/opacity, balance scale to 0.94 only), still under reduced motion.
   Balance block is one button: "Total balance" + eye icon, `BalanceHeadline` 56 px. Tap hides it
   (and every `HiddenAmount`). First launch: skeleton. Later launches: stored balance with
   "Updating…" in place of the label while it refreshes.
3. `WalletTypeChip` (only with more than one wallet kind), then `ActionTiles`: Receive, Send
   (hubs), Exchange, Scan (QR scanner; `parseScan` routes an address to Send prefilled).
4. Notices: "Get a little TRX" (warning, only while `feeIsInTrx()`), then the setup card
   (`HomeFinishSetup`: ring, "N steps left", open steps only, backup first).
5. `QuickSend`: "+" (Send hub) and recipient chips from `useQuickSendRecipients` (keep its shape:
   `{ recipients: { address, name? }[], isLoading }`).
6. `AssetGrid`: two cards, token-colour edge (inset shadow), USD first. Tap pushes to the asset
   detail (slide). `ScheduledPayments` slot behind the `scheduledPayments` flag.
7. "Recent activity" sheet: USDT and TRX merged, 5 rows, "See all" opens the Activity tab. The
   empty state lives inside it ("No transactions yet" + filled "Receive USDT" for a new wallet).

## Activity tab (code `src/pages/(app)/(activity)/ActivityPage.tsx`)
Title, filter chips (All, Sent, Received, Exchange, Batch), the merged history sheet with "Show
more". Exchange rows: counterparty is the exchange address, labelled "Gasless exchange". Batch
shows the batch list and "New batch transfer". Rows open the detail Modal.

## Asset detail (`tg-wallet-asset-light.png`, code `AssetDetail.tsx`, route `/transactions/:token`)
96 px coin, "{Token} balance", USD headline 44 px, token amount in `ds-text-secondary`, round
actions (Send, Receive, Exchange; Buy for TRX), then the token's **full** history: 20 rows per
page, "Show more" ButtonCell (TronGrid fingerprint). Every row opens the transaction detail Modal.
Unknown tokens redirect to Home. No USD price: the token amount becomes the headline.

## Send flow
1. **Form:** amount is the hero (see `flows.md` Amount input). Recipient `Input` with paste and QR
   `IconButton`s. A fee row shows the fee range in TRX before confirm. MainButton "Continue",
   disabled until valid, with the reason in an inline hint.
2. **Confirm:** Modal or page with Section rows: To (AddressAvatar + short address, full address on
   tap), Amount, Network fee (TRX), Total. MainButton "Send 120 USDT", then passcode/biometry.
3. **In progress:** while the request runs the MainButton shows `loading`. Never go back to the form.
4. **Result:** below.

## Result (code `TransactionResultPage.tsx`; route `?status=submitted|failed|unknown&kind=transfer|exchange&token=`)
| State | Look | MainButton | Haptic |
|---|---|---|---|
| submitted, pending on chain | Neutral grey circle with Spinner, "Sending…" / "Exchanging…", "Waiting for the TRON network to confirm it…", explorer + share plain buttons, notifications card | Done | none |
| submitted, confirmed | Green check pops in (`SPRING.pop`), "Sent" / "Exchange sent", `celebrate()` once per txid | Done | success (inside celebrate) |
| submitted, still pending after 3 min | Same as pending, text "taking longer than usual" | Done | none |
| submitted, failed on chain | `ErrorState` "The network rejected the transfer", txid as error id | Try again | error |
| failed (refused before broadcast) | `ErrorState` (danger) with the error id; plain "Back to Home" | Try again | error |
| unknown (may be on chain) | `ErrorState tone="warning"` "Your transfer may already be sent", tx hash link, error id; plain "Back to Home" | Check history | warning |
Polling: `fetchTransactionStatus(txid)` (full node `gettransactioninfobyid`) every 3 s for 3 minutes.
Never confetti, "Sent" or a success haptic before `confirmed`. Never offer "Try again" for unknown.

## Receive (code `ReceivePage.tsx`; a page, never a sheet)
USDT | TRX `SegmentedControl` → coin 80 px with a TRON badge → "Your USDT address" → warning
with the token and network in bold → address card (full address in mono, centred; filled
"Copy address" = the one primary action + bezeled QR toggle that expands the card) → facts
Section (Network, Arrives in, Fee to receive) → "Important to know" (3 one-sentence notes) →
notifications card → bezeled "Share address". Copy: `hapticNotify('success')` + bottom toast
"Address copied". After setup: success badge and a plain "Go to wallet". No tab bar.

## History rows and transaction detail
Rows (`HistoryRow`): AddressAvatar 40, short address, date ("Today at 11:08 AM", "Yesterday",
"November 8 at 1:08 PM"), signed amount after ("+120 USDT" `ds-success` / "−46.5 USDT" text)
and "Received"/"Sent". Rows are buttons with a full `aria-label`. Detail Modal (`Transaction`
entity): signed amount, status from the chain, date, sender and receiver (tap to copy), "View in
explorer", "Share". Dust under 0.0001 is hidden (address-poisoning spam).

## Settings (code `AppSettingsItems.tsx`, `AppSettingsPage.tsx`)
TGUI `Section`s with headers: General (Language → Modal list, Edit wallet name), Security
(biometrics switch, Back up recovery phrase, Back up private key) with a footer that explains the
risk. Icon tiles: 32 px rounded square, white glyph on `ds-accent`. The destructive action sits
alone in the last Section (`ButtonCell mode="destructive"`), opens a confirm Modal (filled
`ds-danger-solid` "Remove wallet" + gray "Cancel", `hapticImpact('heavy')` on confirm). App
version centred at the bottom.

## Empty / error / loading
See `quality.md` (Skeleton and empty rules). Offline: inline `InlineStatus` at the top, keep the cached data visible.
