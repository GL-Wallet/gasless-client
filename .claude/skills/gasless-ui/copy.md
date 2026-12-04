# Copy

## Positioning (say it the same way everywhere)
- Your own address: "Your own TRON address. Only you have the keys."
- Transfer fee: "Network fee about $1, paid in TRX." Users need a little TRX in the wallet to send
  USDT; when they have none, offer "Get TRX" (Exchange).
- Never write "no TRX needed", "fee paid in USDT", "free", "zero fees" or "instant" about transfers.
  Say "usually under a minute" only where it is measured.
- One exception: the Exchange screen (USDT to TRX) charges its own fee in USDT, so
  `exchange.fee.trx` ("No TRX needed: the fee is paid in USDT") is true there. Use it nowhere else.

## Rules
1. Short and plain. A label is 1-3 words. A hint is one sentence of 12 words or fewer.
2. Sentence case everywhere ("Transaction history", "Back up recovery phrase").
3. Verbs on buttons: "Send", "Receive", "Copy address", "Try again". Never "OK" or "Submit".
4. Put the amount and token in confirm buttons: "Send 120 USDT".
5. Numbers through `Intl` (`formatUsd`, `formatToken`, NumberFlow with the i18n locale): "$250.50"
   (two decimals with cents, none when whole), token amounts without trailing zeros
   ("250.5 USDT"), minus sign "−" for sent amounts. Never build numbers with string concatenation.
6. Addresses: short form `TXYZo…kAeBf` in rows. Full address where the user checks or copies it.
7. Dates: `formatWalletDate()`: "Today at 11:08 AM", "Yesterday", "November 8 at 1:08 PM" (no
   year in the current year), in the user's locale.
8. Errors say what happened and what to do: "Not enough USDT. You need 121 USDT including the
   fee." Never raw codes, stack traces or "Something went wrong" alone. Add the error id.
9. No crypto jargon on main screens: "network fee", not "energy" or "bandwidth". Say "TRON
   network"; "TRC-20" only in the receive warning.
10. Do not blame the user. No exclamation marks ("Sent", not "Sent!").
11. All strings go through i18next `t('key', 'Default')` with keys in en, ru and uk (`quality.md`).
12. Outcome wording is exact: "Sending…" while not confirmed, "Sent" only when confirmed,
    "may already be sent" when unknown. Never "Sent" for submitted.

## Approved strings
| Place | Text |
|---|---|
| Home balance label | Total balance |
| Round actions | Send · Receive · Exchange · Buy (TRX only) |
| History header | Transaction history |
| History empty | No transactions yet |
| Receive warning | Send only USDT on the TRON network (TRC-20). Tokens sent from other networks can be lost. |
| Copy | Copy address → Address copied |
| Result submitted | Sending… / Exchanging… · Waiting for the TRON network to confirm it. You can leave this screen. |
| Result confirmed | Sent / Exchange sent |
| Result rejected on chain | The network rejected the transfer |
| Result unknown | Your transfer may already be sent |
| Fee row | Network fee · about $1 (TRX) |
| Destructive | Remove {wallet} → Remove {wallet}? → Remove wallet / Cancel |
