# Flows: confirm, PIN and biometry, amount, address, validation

These are the money screens. Mistakes here cost users funds, so the rules are strict.
Signing and keys live in `src/kernel/` (auth, tron, cloud-storage): UI work must not change them.

## Confirm step
- Always show a confirm step before signing: recipient, amount, network fee in TRX, total.
- The MainButton text carries the amount and token: "Send 120 USDT". Its label change from
  "Continue" to "Send 120 USDT" triggers the 700 ms relabel cooldown in `useMainButton`, so a
  double tap cannot confirm by accident. Do not bypass it.
- Show the full recipient address on the confirm screen (or on tap). Users compare the first and
  last characters: never truncate in the middle without a way to see it all.
- The fee shown is a range or an estimate ("about 3–6 TRX, about $1"). If the fee cannot be
  loaded, disable confirm and say why, with a Retry.
- After confirm: MainButton `loading: true` while the request runs. Then `reportOutcome()`
  (`src/features/wallet-actions/model/outcome.ts`) navigates to the result page. Never navigate
  back to the form on success or unknown.

## PIN and biometry
- The passcode keypad is ours (`src/kernel/auth/ui/PasscodePad.tsx`, `PasscodeRequired.tsx`).
  Ask for it with `authenticate({ redirectTo })` from `useAuth()`; do not build another keypad.
- Biometry (`src/shared/hooks/useBiometry.ts`) is optional and offered in "Finish setting up" and
  Settings. Biometry failure or cancel falls back to the passcode, never to "skip".
- Wrong passcode: `hapticNotify('error')`, shake is optional (transform only), clear the dots,
  keep the keypad. Do not say how many attempts are left unless the limit is real.
- Session replay is paused on seed/PIN/key screens (AnalyticsBridge `SENSITIVE_ROUTES`). Add any
  new sensitive route there.

## Amount input
- Large (34–44 px), `inputMode="decimal"`, tabular numbers, token after the number.
- Accept both "," and "." as the decimal separator; store a dot. At most 6 decimals for USDT/TRX.
  (The sprint1 transfer form does not normalise "," yet: fix it in the Send migration.)
- "Max" is a plain button (`getMaxAmount` in `WalletTransferForm.tsx`). For USDT, Max is the USDT
  balance: the fee is TRX, so it is not subtracted. For TRX, Max keeps back the bandwidth cost
  and, for a new recipient, the activation fee.
- Show the USD value under the amount when there is a price.
- Insufficient balance and insufficient TRX for the fee are separate messages, each with a way out
  ("Get TRX" opens Exchange).

## Address and QR
- `Input` with paste and QR `IconButton`s (`scanQrCode()` from `@/shared/lib/telegram`).
- Trim spaces. Validate as a TRON base58 address (T…, 34 chars). Reject the user's own address.
- A QR payload may be `tron:<address>?amount=`: take the address, offer the amount.
- An address that is not yet activated costs an extra activation fee (1.1 TRX reserved): show it
  in the fee row before confirm.

## Validation timing
- Do not show errors while the user is still typing a field the first time. Validate on blur, then
  live once the field was touched or the form was submitted (react-hook-form `mode: 'onTouched'`).
  The sprint1 transfer form uses `mode: 'onChange'`: change it in the Send migration.
- The MainButton is disabled while the form is invalid, and the reason is always visible inline
  (never only a disabled button).
- On submit with errors: focus the first invalid field and `hapticNotify('error')` once.
- Server-side errors after submit go to `ErrorState` (with the error id), not to a field.
