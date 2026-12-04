# Copy

## Positioning (say it the same way everywhere)
- Your own address: "Your own TRON address. Only you have the keys."
- Transfer fee: "Network fee about $1, paid in TRX." Users need a little TRX in the wallet to send
  USDT; when they have none, offer "Get TRX" (opens Exchange preset USDT → TRX). The Wallet action
  is always "Exchange". With the fee in USDT (`v2Fees`, `feeIsInTrx()` false) show no TRX prompts.
- Never write "no TRX needed", "fee paid in USDT", "free", "zero fees" or "instant" about transfers.
  Say "usually under a minute" only where it is measured.
- One exception: the Exchange screen (USDT to TRX) charges its own fee in USDT, so
  `exchange.fee.trx` ("No TRX needed: the fee is paid in USDT") is true there. Use it nowhere else.

- Fee row format: TRX first, USD in brackets: "Network fee · 3.6 TRX (about $1)". To a new
  address: "1.1 TRX (new address)". Never add USDT and TRX into one total: "120 USDT + 3.6 TRX fee".
- If the wallet lacks TRX for the fee, say so on the form, before confirm, with "Get TRX".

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
13. Name the token and amount in errors and pair each blocking error with its fix link:
    "Not enough TRX for the fee. You need 3.6 TRX." + "Get TRX".
14. Warnings put the token and network in bold: "Send only **USDT** on the **TRON network (TRC-20)**."
15. "Got it" is allowed for one-time acknowledgements. Still never "OK".
16. Empty states: what will appear + one action ("No transactions yet" / "Your sends and deposits
    will show up here." + "Receive USDT").

## Approved strings
| Place | Text |
|---|---|
| Home balance label | Total balance |
| Balance refreshing | Updating… |
| Balance hidden (a11y) | Balance hidden. Tap to show. |
| Tabs | Wallet · Activity · Rewards · More |
| Setup card | Finish setting up · {count} steps left |
| Round actions | Send · Receive · Exchange · Buy (TRX only) |
| History header | Transaction history |
| History empty | No transactions yet · Your sends and deposits will show up here. · [Receive USDT] |
| Receive title | Your USDT address / Your TRX address |
| Receive facts | Network · TRON (TRC-20) / Arrives in · About 1 minute / Fee to receive · None |
| Receive notes header | Important to know |
| Receive warning | Send only **USDT** on the **TRON network (TRC-20)**. Other tokens or networks will be lost. |
| Copy | Copy address → toast "Address copied" (bottom, 2.5 s) |
| Result submitted | Sending… / Exchanging… · Waiting for the TRON network to confirm it. You can leave this screen. |
| Result confirmed | Sent / Exchange sent |
| Result rejected on chain | The network rejected the transfer |
| Result unknown | Your transfer may already be sent |
| Fee row | Network fee · about $1 (TRX) |
| Destructive | Remove {wallet} → Remove {wallet}? → Remove wallet / Cancel |
