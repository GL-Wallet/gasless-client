# Screen templates

Every screen: page background `bg-tg-secondary-bg`, 16 px side padding, Telegram native header
(no in-app back arrow: use the Telegram BackButton). Light and dark must both match the references.

## Home (`docs/design/references/tg-wallet-home-*.png`, code `WalletHome.tsx`)
1. Header row: wallet chip centred (opens wallet manager), settings `IconButton` right.
2. "Total balance" (Subheadline 2), then `BalanceHeadline` 56 px: grey "$", bold number, NumberFlow.
3. Round actions: Send, Receive, Exchange (gap 24 px).
4. Asset cards: one `rounded-2xl bg-tg-section` Cell per token. Coin Avatar 48, name, "250.5 USDT"
   subtitle, USD value after. Tap pushes to asset detail with the shared coin icon.
5. Optional "Finish setting up" Section (biometrics, backup).
6. History sheet: full-bleed, `rounded-t-[20px]`, last 5 rows, "See all" ButtonCell.
Loading: skeletons in the same shapes. Zero balance: keep the layout, show "$0", and Receive is the obvious action.

## Asset detail (`tg-wallet-asset-light.png`, code `AssetDetail.tsx`)
96 px coin (shared element), "{Token} balance", USD headline 44 px, token amount in hint colour,
round actions (Send, Receive, Exchange; Buy for TRX), history sheet with up to 30 rows.
If there is no USD price, the token amount becomes the headline.

## Send flow
1. **Form:** amount is the hero: big input, token picker as a `SegmentedControl` or Cell,
   "Max" plain button, USD hint under it. Recipient `Input` with paste and QR `IconButton`s.
   A fee row shows the fee before confirm ("Fee about $1, paid in USDT"). The primary action is the
   BottomButton "Continue". It is disabled until the form is valid, and says why in a hint.
2. **Confirm:** a `Modal` or page with Section rows: To (AddressAvatar + short address),
   Amount, Fee, Total. BottomButton "Send 120 USDT". The amount is in the button text.
3. **In progress:** Placeholder with Spinner, "Sending…". The BottomButton is hidden. Never go back to the form.
4. **Result:** see below.

## Result
Success: large green check, "Sent", amount, recipient, "Done" BottomButton, "View in explorer"
plain button. Call `celebrate()` once (haptic success + light confetti). Failure: red icon, a
plain reason, `ErrorState` id, "Try again" primary, "Back to wallet" plain. Pending ("submitted"):
neutral icon. Never confetti before the transaction is on chain.

## Receive
Modal or page: Title "Receive USDT", hint "Send only USDT (TRC-20) or TRX on the TRON network",
QR in a white rounded box (also in dark mode), the full address in a Cell with copy, and a primary
"Share address" button. Copy gives `haptic.notify('success')` and a toast "Address copied".

## List / history
Full-bleed `HistorySheet` or `Section`. Rows: AddressAvatar 40-48, short address, date
("Today at 11:08 AM", "Yesterday", "November 8 at 1:08 PM"), signed amount after with
"Received" (ds-success) / "Sent" (hint). Group by day for long lists. Row tap opens tx detail in a Modal.

## Settings
`List` of `Section`s with Cells and Navigation chevrons. Section header and footer text explain
risky settings. Destructive actions sit in their own last Section in `text-tg-destructive`, and
need a confirm `Modal`.

## Empty / error / loading
- Loading: skeleton in the final shape (never a full-page spinner after the first launch).
- Empty: `Placeholder` with a small illustration or icon, one sentence, one action
  ("No transactions yet. Receive USDT to get started." + "Receive").
- Error: `Placeholder` / `ErrorState`: what happened, what to do, "Try again". Show the error id for support.
- Offline: inline `Banner` at the top. Keep the cached data visible.
