# Dribbble concept: Telegram Wallet redesign (30 s video, owner supplied 2026-12-04)

This is a concept shot, not a shipped product. Take patterns and flows only. Never copy its artwork, logos or brand.
Files: `source.mp4`, plus key frames `frame-<t>s.png`.

## Patterns, and how Gasless uses them

| t | Pattern | Gasless adoption |
|---|---|---|
| 0–2.5 s | **Hero emblem behind the balance.** A soft 3D logo sits behind "Total balance". On scroll, the hero collapses and the balance stays readable. | Home hero: our 3D emblem (USDT/TRX coin) behind the balance, with a scroll-linked collapse (transform/opacity only; respect reduced motion). |
| 2.5 s | **A segmented chip under the balance** ("Wallet / Ton Space") | Use it for the wallet type or account: "Gasless / TronLink", when a connected wallet exists. Otherwise hide it. |
| 3–6 s | **4 square action tiles** (Deposit · Send · Exchange · QR) | Our hub actions: Receive · Send · Exchange · Scan. Scan opens the QR scanner straight away (an address goes to Send prefilled; a pay link goes to the pay sheet). |
| 6–7 s | **Quick transfer row:** "+" plus recent contacts as chips, scrolling sideways | Home "Quick send" row from the address book or recent recipients. One tap opens Send with the recipient prefilled and the amount-first keypad. "+" opens the Send hub. |
| 7–10 s | **Assets as a 2-column card grid** with a coloured edge accent per token | Optional with 2 tokens. A 2-column layout of USDT and TRX can replace the list, with the edge colour from the token brand. |
| 9–10 s | **Scheduled payments:** horizontal cards (service image, amount, next date) plus "+" | New "Scheduled / recurring payments". Because Gasless is non-custodial, it cannot auto-debit. Design it as a reminder: the bot notifies on the due date, then one-tap pay (prefilled; the user signs). Fits payroll and subscriptions. Needs a spec. |
| 10–12 s | **Transaction list with contact identity:** avatar, contact name, "Sent to: K2…12gR", amount, time | The Activity row shows the contact name or label from the address book when known, otherwise the short address. |
| 11 s | **Bottom tabs** (Contacts · Wallet · Chats · Settings) | We keep Wallet · Activity · Rewards · More. A Contacts tab is an option later. |
| 13–14 s | **Dark mode** with the same layout; the hero emblem in dark glass | Our tokens follow the Telegram theme; the hero asset needs light and dark variants. |
| 15–17 s | **An incoming payment request drops in as a banner from the top** ("FANCY · Subscription $5990 · [Pay]") | In-app banner for payment requests and links (startapp `pay_…` or a bot push opens the app): a compact banner with a Pay CTA. |
| 17–20 s | **The banner morphs into a checkout sheet** (shared element): cover image, merchant name plus verified link, title, description, big amount, "Until 19 June" (expiry), "Choose balance" row (USDT 25,360.4 ›), a "Pay 5,990 USDT" CTA | The **payment link / merchant checkout** design for `/pay/<id>` and payment requests: merchant header, description, amount, expiry, the source wallet selector (in-app or connected wallet), and our fee row ("+ ~$1 fee in TRX / 1 USDT"), then the Pay CTA, PIN, and wallet signing. |
| 20–23 s | **Success:** a green check pops over the cover; date and time; "−5,990 USDT"; toggle "Pay every 19th day of month"; Done | The result for paid requests: check pop (spring), amount, a timestamp, an optional "Remind me monthly" toggle (creates a scheduled reminder), and Done. Confetti/check only once the payment is confirmed on chain (house rule); show "Sending…" until then. |
| 26–30 s | **The scheduled card appears in the Scheduled payments row** after Done | After enabling the reminder, the new card animates into the Home "Scheduled" row (layout animation). |

## Motion notes
- Banner → sheet is a shared-element morph (about 350–450 ms spring), and the background dims.
- The success check pops (scale 0.6 → 1, spring) and overlaps the cover image edge.
- The hero emblem has slow ambient light movement (subtle; idle only).
- List and card insertion uses a layout animation.
