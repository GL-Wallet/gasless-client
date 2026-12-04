# 015: Own-wallet UI in TGUI: connect, switcher, signing
Status: built on branch `ui/own-wallet` (from `feat/tgui`, with `proto/own-wallet`
merged in as b47275f). Not pushed.
Depends on: 007 (signer, adapters, tamper checks, storage). This spec only changes the
UI and the wallet list actions. The 007 safety checks are unchanged.
Design rules: `docs/design/TGUI-FIRST.md` (TGUI components first, Walt as the north
star) and `docs/design/UI-SCORE.md` (every screen ≥ 90).

## Problem
The 007 prototype worked, but its screens were the old app's shadcn drawers:
- a long connect page with a single generic phone icon;
- a wallet drawer without balances, edit or a clear active wallet;
- a confirm drawer with the signing details as plain text;
- on a computer, the web build stretched to the full window.

## What changed
1. **Connect a wallet** (`features/wallet-connect`):
   - `ConnectWalletSheet`: a TGUI Modal with a header, an X and a dim overlay. It closes
     itself after a wallet connects.
   - `ConnectMethods`: the content of both the sheet and the `/connect-wallet` page:
     - one TGUI Section per way to connect: found on this device, any wallet app
       (WalletConnect), and open Gasless in a wallet app or get the wallet;
     - every wallet row is a Cell with an Avatar:
       - TronLink, TokenPocket, OKX and Bitget show their logos. These are the icons
         that their `@tronweb3` adapters (MIT) already ship;
       - Trust Wallet, SafePal and other WalletConnect wallets show a monogram in the
         brand colour;
     - while WalletConnect waits for approval, a Cell with a TGUI Spinner says "Waiting
       for approval", and the deep-link section is hidden;
     - one footer explains the list, instead of the same subtitle on every row;
     - the trust line is "Gasless never asks for your recovery phrase."
   - The `/connect-wallet` page keeps its route and query (`entry`, `wallet`,
     `reconnect`, `address`). It has a TGUI LargeTitle header above `ConnectMethods`.
2. **Wallet switcher** (`features/wallet-switcher`, new):
   - `WalletSwitcherTrigger`: the pill on the Wallet tab. It has the avatar, the name and
     a chevron, and is 44 px tall.
   - `WalletSwitcherSheet`: a TGUI Modal with a list of wallets and an "Add a wallet"
     section.
     - **Wallet rows.** Each row is a Cell:
       - left: the avatar, with a link mark when the wallet is connected;
       - text: the name, then where the keys live ("Gasless", "TronLink",
         "Trust Wallet"). The address is in Receive: at 360 px it left no room;
       - right (`after`): the USDT balance and a TGUI Selectable
         check on the active wallet.
     - **Add a wallet.** Three Cells: Create, Import and Connect. On the web, only
       Connect (no in-app wallets there).
     - **Edit mode** (`EditWalletList`):
       - rename inline, up to 24 characters;
       - reorder by drag, or with the arrow keys;
       - remove, with a confirm modal (`RemoveWalletModal`), then an Undo toast;
       - an in-app wallet whose phrase is not backed up gets a "Back up first" button.
   - `WalletSwitcher` = trigger + sheet. `WalletManagerDrawer` re-exports it, so the
     existing imports keep working.
3. **Signing with a connected wallet** (`features/wallet-actions`):
   - `SigningSheet`: one TGUI Modal for the whole flow. Its `data-phase` attribute tells
     tests which step is showing:
     - `review` ("Review and sign"):
       - the amount, large (`SignHero`), then "to TRc1…z2Ab on TRON · + 4.2 TRX fee";
       - the list of requests as a TGUI Timeline (`SignSteps`);
       - "reject if different" and the trust line;
       - Sign and Cancel;
     - `progress` ("Signing"):
       - a TGUI Spinner, "Confirm in TronLink" and "Request 2 of 2" with bars;
       - the Timeline, where each request is signed, waiting or still to come;
       - "Open TronLink" (WalletConnect only) and Cancel;
     - `sending` ("Sending"): a Spinner and the Timeline with every request signed.
       The sheet cannot be dismissed while the relay call runs;
     - `error` ("Not sent"):
       - the amount and recipient that were not sent;
       - `WalletErrorState` (the error, "nothing was sent", the error ID);
       - Try again (back to review) or Reconnect, and Close.
   - The send form shows `SigningSheet` instead of `TransactionDrawer` for a connected
     wallet. A Cancel shows a toast and stays on the form. Other signing errors show in
     the sheet. The in-app wallet keeps `TransactionDrawer` and the in-progress page.
   - The in-progress and result pages use the same `WalletSigningPrompt` /
     `WalletErrorState` (exchange and TRX sends still go there).
4. **Badges**:
   - `WalletKindBadge` shows "Connected · TronLink" under the trigger on Home.
   - `WalletKindTag` shows "Gasless" or the wallet app in the switcher rows.
5. **Web mode** (no Telegram): `MainLayout` sets `html[data-runtime="web"]` and keeps
   the app in a centred column, 480 px wide. Sheets follow the column from 520 px
   (`globals.css`).
6. **Contrast**: inside `.ds-aa` (all of these sheets and the connect page):
   - filled buttons use Telegram's button colour darkened in OKLab;
   - in light mode, link and accent text are darkened the same way;
   - TGUI hint text uses `--ds-text-secondary`.
   The hue stays Telegram's. Telegram's own bottom button is not affected.

## Integration points (for the sibling branches)
- **Onboarding**:
  - `<ConnectWalletSheet open onOpenChange entry="onboarding" onConnected? />` opens
    connect in place.
  - `<ConnectMethods entry … />` embeds the methods in a page.
  - `/connect-wallet?entry=<where>` is the full page. `entry` goes to analytics.
- **Send**: render `SigningSheet` for `isExternalWallet(wallet)`:
  ```ts
  interface SigningSheetProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    steps: SignStep[] // { purpose: 'payment'|'fee'|'exchange'|'trx', amount, token, to }, in prompt order
    onSign: () => void // build the txs and call the signer (useObtainSigner)
    signing: boolean // true from the tap until the flow settles
    error?: AppErrorInfo // a WALLET_* error: shown in place, nothing was sent
    onDismissError?: () => void
    nativeButton?: boolean // the caller drives Telegram's MainButton: useSignButtonText()
    summary?: ReactNode // optional block above the review
  }
  ```
  While a request is open or an error shows, hide the MainButton: the sheet has its own
  Cancel and Try again. `WalletTransferForm` is the reference wiring.
- **Wallet tab**:
  - `<WalletSwitcher />` is the trigger plus the sheet.
  - Alternatively, use `<WalletSwitcherTrigger onClick />` with
    `<WalletSwitcherSheet open onOpenChange />` when the tab owns the state.

## Store actions (entities/wallet)
- `renameWallet(index, name)`: trims the name to 24 characters. An empty name is
  ignored.
- `moveWallet(from, to)`: the active wallet stays the same wallet.
- `restoreWallet(wallet, index, makeActive)`: Undo. It is never applied twice for the
  same kind + address.
- `removeWallet` now keeps the same wallet active. Before, it always moved the active
  index down by one, so removing a wallet below the active one switched wallets.
- **Order**:
  - The order is saved as `order: ["kind:address", …]` in `wallet-storage-connected`.
  - The legacy `wallet-storage` format is unchanged. Older builds ignore `order`.
  - Wallets that `order` does not list go to the end.
- **Undo of a connected wallet**: its session was already ended. It comes back in the
  list, and the next send asks to reconnect. With WalletConnect, that means a new
  pairing.

## Shared files changed (additive)
- `shared/ui/modal-header.tsx`: adds `SHEET_OVERLAY`, `SheetCloseButton`, and
  `ModalHeader` props `titleOnAndroid` and `close`.
- `shared/ui/error-state.tsx`: the operation id no longer breaks at its hyphens.
- `app/_styles/globals.css`: adds `.ds-aa`, the hairline on dark sheets, and the web
  column for sheets.
- `pages/(layouts)/MainLayout.tsx`: adds the web column and `data-runtime`.
- `app/_routes/index.tsx`: adds `/__own-wallet`. It is DEV only and absent from the
  production bundle.
- `shared/lib/analytics`: adds the events `wallet_switched`, `wallet_renamed`,
  `wallet_reordered`, `wallet_removed` and `wallet_remove_undone`. Their props are
  `wallet_type` and `count`, never an address or a name.
- i18n: `docs/specs/i18n/ui-own-wallet.json` (en/ru/uk). It is not yet merged into
  `public/locales`.

## Tests
- Unit: `entities/wallet/__tests__/store-switcher.test.ts` covers rename, reorder
  persisted across a reload, remove keeping the active wallet, and Undo. 40 tests pass
  in total.
- E2E: `e2e/own-wallet.spec.ts` runs a fake TronLink:
  - connect on the web, then send through the relay;
  - the wallet refuses the fee: nothing is sent, and the user sees why.
- Screenshots: `e2e/own-wallet-shots.spec.ts` with `E2E_SHOTS_DIR` set.
  - It captures every state of `/__own-wallet?state=…` in iOS/Android × light/dark ×
    390/360, plus the desktop web.
  - It also records console errors, which must be none.

## Quality gate (UI-SCORE)
- **How it was scored.** In each round, two independent Opus judges scored every state
  against the Walt frames and the rubric. The lower total counts. The JSON is in
  `docs/design/scores/`.
- **TGUI imports** (`@telegram-apps/telegram-ui`, files with an import):
  - before: 20 on `feat/tgui`;
  - after: see the final count in the summary at the end of this file.

## Known gaps
- Home behind the sheets belongs to the Wallet tab. That covers its action labels, the
  "Recent activity" header contrast and the empty state under the tab bar at 360 px.
- The disconnect confirm is a nested TGUI Modal, not Telegram's native popup.
- Android at 360 px: a long wallet name with a five-digit balance wraps onto two lines.
