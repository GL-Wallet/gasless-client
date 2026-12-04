# 013: UI redesign, Send slice

Status: in progress (branch `ui/send`)
Backlog: gap-analysis #1, #3, #4 (docs/design/references/walt/gap-analysis.md)
Repos: gaslesswallet (Mini App only; no server change)

## Problem

Send was a single form: token picker, address field, amount field, fee and a
button, with Batch tabs and a wallet switcher on top. Compared with Walt
(Telegram Wallet, `compare-3-send.png`):

- the amount was not the hero, and there was no keypad;
- errors said what was wrong but not how to fix it ("Not enough TRX" with no way to get TRX);
- the fee showed only after the address was valid;
- there was no confirm step: the passcode was the only review;
- recipients were a bare address field, with no recents, contacts or names.

## Change

### Flow

`/wallet-transfer[/:token]` now shows three steps:

1. **Amount**: the keypad step.
2. **Recipient**: `?step=to` on the same route, so Telegram's BackButton walks back through the steps.
3. **Confirm**: a bottom sheet.

After Confirm come the passcode and then the existing result page.

| Step | What it shows | Primary action (native MainButton) |
|---|---|---|
| Amount | Hero amount with a caret and "≈ $" line, a token pill ("Choose a token" sheet: TGUI Modal, Section, Cells with balances), the "Available … Max" pill, a recipient pill (when prefilled), the fee line, and the keypad | Continue. It is disabled with the reason on screen. With a known recipient it opens Confirm directly. |
| Recipient | "To" field with Paste/Clear and Scan, an @username lookup with Use / Invite (flag), the recipient card with Save as contact (flag), Recent chips, Contacts (flag), then Amount (tap to edit) and Network fee at the bottom | Continue. When disabled, a quiet reason line says why. |
| Confirm sheet | Token icon, amount, ≈ $, To (avatar, name, full address), Network "TRON (TRC-20)", Network fee, Total | "Send 25.5 USDT". This opens the passcode or biometry. |
| Passcode | PasscodeRequired: TGUI PinInput on phones (desktop keeps the old pad), with the reason under the title, such as "Send 25.5 USDT to Alice" | none |
| Result | TGUI Placeholder (status icon as the sticker slot, amount as header), a TGUI Timeline (signed, broadcast, confirmed), explorer links, a support id with a "Copied" Snackbar. The notification opt-in no longer shows on send results. | Done / Try again / Check history (unchanged); "Back to Home" is the native SecondaryButton |

Validation is inline, and each problem comes with a fix link:

| Issue | Message | Fix |
|---|---|---|
| Amount over balance | "Not enough USDT" | "Receive USDT", which opens `receivePath('home', {token})` |
| USDT, TRX below the minimum fee | "Need X TRX for the fee (you have Y TRX)" | "Get TRX", which opens `/wallet-exchange?from=USDT&to=TRX&source=send&trx=<missing>` |
| TRX amount eats the reserve | "Leave X TRX for the network fee" | "Send Y TRX", which sets the maximum |
| Address wrong length or prefix | "Too short: 10 of 34 characters" (or too long), else "A TRON address starts with T and has 34 characters." | Shown after blur or at 34 characters |
| Checksum typo / own address | Plain sentence | none |

Continue is never silently disabled. The reason is on screen: a hero status line on the Amount step, or a footnote on the Recipient step.

### Money logic (unchanged)

`useSendTransfer` (features/wallet-actions/transfer/model) holds the logic moved out of `WalletTransferForm.tsx`:

- **Unchanged:** the signing call, relay call, `inFlightTransfers` idempotency, outcome mapping (`reportOutcome`), retry with the standard fee, the fee formulas (`transferInfo.fee + BANDWIDTH_COST`, `NEW_ACCOUNT_COST`), the TRX reserve rules (spec 002) and the native MainButton.
- **What is new is pure and tested:**
  - `amount.ts`: keypad editing; parsing in comma and dot locales; integer base units for every comparison; maximum and reserve; `checkAmount`.
  - `recipient.ts`: address, @username and scan payload parsing.
  - The draft (`send-draft.ts`): a zustand store, so the draft survives the passcode screen, which unmounts Send.
- The signer gets `Number(amountText)` as before. With the two kernel fixes below, 1.005 USDT signs as 1005000 units.

### Kernel precision fix (two commits, touches signing)

- `f3954a0`: cherry-pick of proto/social-payments `16a367c`. It applies `Math.round` in `createAndSignTrc20Transaction` and `createAndSignTrxTransaction`, because TronWeb throws on a fractional uint256 (1.005 × 1e6).
- `2ee4509`: `Math.floor` becomes `Math.round` in `sendTrx` and `sendUsdt`. Floor under-sent by one unit (1.005 sent 1.004999).

Keep these separate when reviewing: they are the only changes on the signing path.

### Contracts for other slices

- **Home quick send:**
  - `useQuickSend(limit)` returns `{ recipients, open(r) }`.
  - `sendPath({ to, label, token, amount })` returns `/wallet-transfer[/TOKEN]?to=&label=&amount=`.
  - Send applies these params once, then strips them from the URL. With `to` set, Send opens on the keypad with the recipient pill, and Continue goes straight to Confirm.
- **Scan from Home:** `parseScanPayload(text)` returns one of:
  - `{kind:'address', address, amount?, token?}`, for a bare address or a `tron:` URI;
  - `{kind:'payLink', id}`, for `startapp=pay_<id>` or `/pay/<id>` (handled by the social slice's pay sheet);
  - `{kind:'username'}`;
  - `{kind:'unknown'}`.
- **Contact identity:** `RecipientIdentity`, `RecipientChip` and `ContactAvatar` (widgets/send) render the avatar (initials on the address-hue gradient, or the address identicon), then the name, then "to TXYZ…AeBf". The same component is used on the Recipient step, the Confirm sheet, the keypad pill and the Send hub chips.
- **External wallets (own-wallet slice):** `SendFlow` takes `signingNotice` and `externalSignatures`. The Confirm sheet then shows "You will sign {{count}} transactions".
- **v2 fees (flag `v2Fees`):** `FeeOptions` is a "Pay fee in TRX | USDT (soon)" switch plus a credit chip. It is UI only, with no API call yet (v2 spec §11).
- **Exchange deep link:** `/wallet-exchange?from=USDT&to=TRX&source=send&trx=<n>`. The exchange slice should preset USDT to TRX and the TRX target.
- **Keypad:** `src/shared/ui/keypad` takes `onKey(key) => boolean | void`, where false means rejected and plays the error haptic. It also takes `decimal` (`','`, `'.'` or null), `repeatBackspace`, `captureKeyboard`, `haptics`, `disabled` and `label`. The onboarding slice also built a keypad: merge into this one, which is generic and does not own the value.

### Flags

- `socialPayments`: address book (Save as contact, Contacts, contact names) and @username lookup and invite.
- `v2Fees`: fee token switch and credit chip slot.

`flags.ts` is unchanged.

### Shared files touched

- **New:** `src/shared/ui/keypad/*`, `src/shared/lib/passcode-reason.ts`, `src/widgets/send/*` (including `TokenPicker`), `features/wallet-actions/transfer/model/send-summary.ts` (amount and recipient for the result page, sessionStorage, 15 min).
- **New, copied verbatim from proto/social-payments:** `src/features/social/model/{address-book,api,format}.ts`.
- **Replaced:** `src/pages/(wallet)/actions/WalletTransferPage.tsx`, which now renders `<SendFlow>`. Batch stays in the Send hub.
- **Deleted:** `features/wallet-actions/transfer/ui/{WalletTransferForm,TokenPicker,TrxPurchaseLink}.tsx`.
- **Edited:**
  - `widgets/wallet-home/ui/hubs/SendHub.tsx`: chips use `useQuickSend`.
  - `pages/(wallet)/(transaction)/TransactionResultPage.tsx`: Placeholder, Timeline, Snackbar, native SecondaryButton; the notification card only on exchange results. Status logic and outcomes are unchanged.
  - `pages/(app)/(passcode)/PasscodeRequestPage.tsx`: passes the reason.
  - `kernel/auth/ui/PasscodeRequired.tsx` and `PasscodePad.tsx`: UI only. Phones get TGUI PinInput with style overrides on TGUI 2.1 hashed classes (recheck on a TGUI upgrade); desktop keeps the restyled pad (real buttons, labels). Hash check and biometry are unchanged. This also changes the startup passcode screen, and may conflict with other slices that touch kernel/auth.
  - `src/kernel/tron/model/service.ts`: the precision fix above.
- i18n: `docs/specs/i18n/ui-send.json` (en/ru/uk). `public/locales` is not edited.
- Links: `amount=` in `tron:` URIs and `sendPath` accepts a dot only (`normalizeLinkAmount`), so "1,000" is refused instead of read as 1.

**Import cycle note:** `widgets/send` imports `widgets/wallet-home` (AddressAvatar, formatUsd, TOKENS), and `wallet-home`'s SendHub imports `widgets/send`. This is safe because both are used only at render time. Move the shared bits to `shared/` when the Home slice lands.

## Out of scope

- Batch redesign, which keeps its own page.
- Fee payment in USDT or credit. Only the UI slot is built.
- Changes to `TransactionInProgress`, which is shared with Exchange.

## Risks and rollout

- **Signing path:** only the two rounding commits. Everything else on the money path moved without changes (see the money-path review below).
- **Known item:** the TRX maximum drops (for example from 1.1 TRX reserved to 0.345) once the recipient is known and is not new on TRON. This is correct but visible; not changed.
- **Sign-time re-check:** `sign()` runs `checkAmount` again against live balances and the reserve, and closes the sheet if the amount no longer fits.
- **Draft:** it survives the passcode remount and is reset when you leave Send (Home, fix links) and after a submitted or unknown outcome. A refused send keeps it, so "Try again" comes back filled in.

## Verification

- Unit tests (56): `npx esbuild src/features/wallet-actions/transfer/model/__tests__/send.unit.ts --bundle --platform=node --log-level=warning | node`. The file uses vitest-shaped `describe/it/expect`. When vitest lands (ui-own-wallet adds it), rename it to `send.test.ts` and drop `mini-test.ts`.
- Playwright on the dev mock runs the whole flow: amount, recipient, confirm, passcode, relay POST, Sending…, Sent. It also covers every validation state, the TRX new-address maximum (153.1 of 154.2 TRX: 1.1 reserved), quick-send prefill, the scan amount and the v2 fee slot.
- UI score loop (docs/design/UI-SCORE.md): see the scores below and `docs/design/scores/`.

## UI scores

Rubric: docs/design/UI-SCORE.md, with TGUI-FIRST.md for the Telegram-native category. Two independent Opus judges scored 8 variants per screen (light/dark x iOS/Android x 390/360), 5 rounds. The lower judge counts, and the table shows the lowest variant. Per-variant history is in `docs/design/scores/<screen>.json`.

| Screen | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| result-failed | 53 | 70 | 74 | 82 | 84 |
| result-sending | 71 | 76 | 83 | 83 | 83 |
| result-success | 73 | 78 | 79 | 85 | 85 |
| result-unknown | 45 | 77 | 82 | 81 | 84 |
| send-amount-empty | 77 | 77 | 79 | 79 | 80 |
| send-amount-no-trx-fee | 74 | 74 | 78 | 84 | 85 |
| send-amount-not-enough | 57 | 57 | 82 | 85 | 85 |
| send-amount-typed | 80 | 80 | 81 | 82 | 82 |
| send-confirm | 61 | 79 | 83 | 84 | 84 |
| send-recipient-empty | 55 | 69 | 76 | 79 | 79 |
| send-recipient-invalid | 43 | 71 | 75 | 81 | 81 |
| send-recipient-valid | 43 | 69 | 79 | 81 | 81 |
| send-signing-passcode | 60 | 67 | 80 | 71 | 74 |

**No screen reached 90 after 5 rounds.** The round 1 amount-not-enough score (57) came from a capture bug that typed a valid amount; it was fixed in round 3. What still blocks 90, according to both judges:
- No stickers: the result screens use flat status icons in the Placeholder sticker slot. This needs real TGS or Lottie assets.
- Disabled MainButton contrast (about 1.6:1). Telegram draws this button, and the dev mock copies it.
- Android PinInput empty cells stay faint in dark mode. The passcode screen also has no "Forgot passcode?", because no recovery flow exists.
- Amount screen: an empty band remains above the keypad on tall viewports.
- Android dark: the outlined Input label sits on a filled chip.
- Timeline: plain dots, because TGUI Timeline has no per-step icons.

TGUI imports in the send surface (count of imported component names; widgets/send, transfer feature, pages/(wallet), SendHub, kernel/auth/ui): 8 at e78964f, 49 now.
