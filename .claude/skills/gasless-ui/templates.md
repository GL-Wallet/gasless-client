# Screen templates

Every screen: page background `bg-ds-bg` (MainLayout already sets it and the safe-area padding,
16 px sides), Telegram native header, no in-app back arrow (Telegram BackButton). Light and dark
must both match the references.

## Home (`tg-wallet-home-*.png`, code `src/pages/(app)/HomePage.tsx` + `WalletHome.tsx`)
1. Header row: wallet switcher chip centred (44 px tall, opens the wallet manager), settings
   `IconButton size="l"` right.
2. "Total balance" (15 px, `ds-text-secondary`), then `BalanceHeadline` 56 px: grey "$", bold number.
3. Round actions: Send, Receive, Exchange.
4. Asset cards: one `rounded-2xl bg-tg-section` card per token, `Cell Component="button"`, coin
   Avatar 48, name, "250.5 USDT" subtitle, USD value after. Tap pushes to the asset detail.
5. Cards from sprint1 (`src/widgets/home`): empty wallet (filled "Receive USDT" = the primary
   action), "Get a little TRX" warning notice, "Finish setting up" Section, referral/batch Cells.
6. History sheet: full-bleed, `rounded-t-[20px]`, last 5 USDT rows, "See all" ButtonCell.
Loading: skeletons in the same shapes. Zero balance: keep the layout, show "$0".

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

## Receive (code `ReceivePage.tsx`)
Title "Receive USDT", one-line lead, QR in a white `rounded-3xl` box (white in dark mode too),
the full address in a Cell (`select-all`) with copy and share `IconButton`s, the network warning
(`InlineStatus` info: "Send only USDT on the TRON network (TRC-20)…" + the TRX fee note),
notifications card. MainButton "Copy address" (label changes to "Address copied" for 2 s,
`hapticNotify('success')`). After wallet setup: success badge and a plain "Go to wallet".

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
