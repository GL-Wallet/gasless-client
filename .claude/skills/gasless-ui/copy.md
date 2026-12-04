# Copy

## Positioning (say it the same way everywhere)
- Your own address: "Your own TRON address. Only you have the keys."
- Fee: "Fee about $1, paid in USDT. No TRX needed."
Never promise "free", "zero fees" or "instant". Say "usually under a minute" only where it is measured.

## Rules
1. Short and plain. A label is 1-3 words. A hint is one sentence of 12 words or fewer.
2. Sentence case everywhere ("Transaction history", not "Transaction History").
3. Verbs on buttons: "Send", "Receive", "Copy address", "Try again". Never "OK" or "Submit".
4. Put the amount and token in confirm buttons: "Send 120 USDT".
5. Numbers: "$250.50" (two decimals when there are cents, none when whole: "$250");
   token amounts without trailing zeros ("250.5 USDT"); minus sign "−" for sent amounts.
6. Addresses: short form `TXYZo…kAeBf` in rows. Show the full address only where the user checks
   or copies it.
7. Dates: "Today at 11:08 AM", "Yesterday", "November 8 at 1:08 PM" (no year in the current year).
8. Errors say what happened and what to do: "Not enough USDT. You need 121 USDT including the
   fee." Never show raw codes, stack traces or "Something went wrong" alone. Add the error id for support.
9. No crypto jargon on main screens: "network fee", not "energy" or "bandwidth". Say "TRON network", not "TRC-20",
   except in the receive warning.
10. Do not blame the user. Do not use exclamation marks (write "Sent", not "Sent!").
11. All strings go through i18next `t('key', 'Default')`.

## Approved strings
| Place | Text |
|---|---|
| Home balance label | Total balance |
| Round actions | Send · Receive · Exchange · Buy (TRX only) |
| History header | Transaction history |
| History empty | No transactions yet |
| Receive warning | Send only USDT or TRX on the TRON network |
| Copy toast | Address copied |
| Result success | Sent |
| Result pending | Transaction submitted |
| Fee row | Network fee · about $1 |
