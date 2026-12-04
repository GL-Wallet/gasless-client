# Walt system: 1:1 layout spec (owner, 2026-12-04: "I want 1-1")

The owner said: "you have Walt frames, just achieve the same UI. They probably use the TG UI kit, just a little adapted. Use all their approaches to layout, view and logic." We copy Walt's LAYOUT SYSTEM 1:1: structure, metrics, hierarchy and components. We do not copy their brand, mascots or artwork (stickers come from our Telegram set).

The measurements come from `references/walt/frames/ref-*.png` (iPhone, dark, 390 pt wide), in points.

## Global (fix once in a theme layer, then every screen inherits it)
| Token | Walt | What's wrong now |
|---|---|---|
| Page background | secondary_bg (near-black in dark, #EFEFF4-ish in light) | — |
| **Section card** | **inset grouped**: margin 16 left/right, **radius 12**, bg = section_bg, no border, no shadow | full-bleed square sections, outlined cards |
| Gap between sections | 20–24 | uneven, 40+ |
| **Section header** | OUTSIDE the card, above it: 15 pt regular, hint colour, sentence case ("General settings", "How it works"), inset 16+16; 6 pt above the card | inside the card, accent blue, bold |
| Section footer | 13 pt hint, under the card, inset 32 | ok-ish |
| **Cell** | height 52–56 (one-line) / 60–64 (two-line); padding 16; title 17 regular text_color; subtitle 15 hint; value right-aligned 17 hint + chevron 13 pt hint; separators inset from the text start | 64+ tall, chevrons big and white |
| **Settings icon** | **30×30 rounded square, radius 7, distinct solid colour per row** (red bell, green passcode, purple language, grey currency, blue ID, green tier, orange support, cyan FAQ, yellow news), white glyph 18 pt | identical 64 pt blue circles |
| Asset / list avatar | 40–44 circle | 48–56 |
| Link rows | text in accent colour inside a card ("User Agreement", "Privacy Policy") | — |
| Destructive | its own card, a destructive-colour title, centred or leading | ok |
| Large page title | 28–34 bold text_colour, centred on hero pages | accent-blue titles (WRONG everywhere: titles are never accent) |
| Primary button (in-page) | height 50, radius 12 (pill on hero), accent fill, 17 semibold white; or a WHITE pill on coloured hero backgrounds | grey tinted buttons, accent text on grey |
| Icon button next to a CTA | 50×50 circle (copy, QR) | square-ish |
| Bottom tab bar | floating pill, blurred, 4 items, the active one has a tinted capsule | ok, keep |
| Accent use | ONLY interactive things: links, primary buttons, the selected tab, network values that are tappable | headers, titles and "TRX" labels are accent (wrong) |

**Telegram header:** Walt keeps Telegram's own header (back / ⋯). We use the native BackButton/SettingsButton; no custom headers.

## Screen patterns (copy them 1:1)
1. **Referral / Rewards** (ref-26, ref-27)
   - Hero block across the full width at the top: a soft gradient from the accent colour to a darker shade, the sticker centred (about 120), a 2-line bold white title 28 ("Earn up to $X for inviting a friend"), a white 85% subtitle 17;
   - a white pill "Share link" (height 50) plus a 50 pt round translucent copy button.
   - Then the "How it works" section: numbered cells (a 36 pt circle with a 17 pt numeral, measured on ref-26; a title; a sub-line with the reward highlighted), the last row with a gift icon.
   - Then "Your friends" (Avatar 40, @name, subtitle "Earned 6.2 TRX", value on the right), then "Frequently asked" (chevron rows), then a Terms link.
   - The claim block goes in a card: "Available to claim 8.3 TRX" (title 17, value 28 bold), the min-limit footnote, and an accent "Claim" button full width when it's ≥ the minimum (disabled with an explanation otherwise).
2. **More / Settings** (ref-37, ref-38)
   - Cards of cells with coloured 30 pt square icons. Groups: [Notifications, Passcode & Face ID (On), Language (English), Currency]; [Wallets, Batch transfers / Payroll, Address book]; [Contact support, FAQ, News channel]; [Terms, Privacy] as accent link rows.
   - The danger zone ("Remove wallet") goes on its own page under Wallet settings, NOT on the main More page.
   - The version sits in the footer: 13 pt hint, centred.
3. **Receive / address** (ref-16, ref-18)
   - A centred 72 pt token icon with a 24 pt network badge, a bold 28 title "Your USDT address", a 17 subtitle "Send only USDT on TRON (TRC-20). Other tokens may be lost".
   - A card with the address (17, monospace-ish, wrapped in 2 lines), then a full-width accent "Copy address" (50, radius 12) plus a 50 pt QR square button. The QR toggle expands the card.
   - An info card: Network ▸ Tron (TRC20) in accent, Min deposit, Est. arrival.
   - "Important to know" bullets in a card.
   - A toast "Address copied".
4. **Method hub** (ref-11): a big bold centred title, grouped sections "Cash" / "Crypto", each a card with rows of a 40 pt coloured circle icon, title 17, subtitle 15 hint, chevron. A footer info row with an icon.
5. **Asset detail** (ref-32): a 56 pt icon, name plus a chip, a big value 34 bold, change in red/green, chart, a period segmented control, an info link row, a "Your portfolio" card, and a sticky bottom bar of 2 accent pill buttons plus a ⋯ circle.
6. **Home** (`home-target-owner.png`): the balance block, 3 circle actions, asset cards, a history sheet; asset rows use the 44 pt avatar and the subtitle "250.5 USDT · $1.00".
   - **Top, pixel-matched to `references/walt/tg-wallet-home-dark.png`** (2026-12-04, ui/home-pixel). Measured by script (pixel runs on the PNG; screen = 780 px for 390 pt, so 2 px per pt; y is from the bottom of Telegram's header, taken as ref y = 252 px, i.e. the top of our web view). Ours: mock balance $250, dark, 390×844 @2x, after the glass merge (page #000). Tolerances: position ±1 pt, cap-height ±0.5 pt, run width ±2 %, stem ±1 px.

     | Element | Reference | Ours | Δ | CSS (home-life.css) |
     |---|---|---|---|---|
     | "Total Balance" cap-height | 9.5 pt | 9.5 | 0 | 13 px / 400, line-height 16 |
     | "Total Balance" baseline y | 41.5 | 42.0 | +0.5 | `--hl-top-pad: 16.5px` |
     | "Total Balance" run width | 75.0 | 75.0 | 0 | letter-spacing −0.4 px |
     | "Total Balance" stem | 3 px | 3 px | 0 | weight 400 |
     | "$" height / width | 39.5 / 24.0 | 39.0 / 24.5 | −0.5 / +0.5 | 0.96 em, hint grey |
     | Digits height (cap) | 34.5 | 34.5 | 0 | 47.5 px / 700 |
     | Digits baseline y | 93.0 | 93.5 | +0.5 | `--hl-label-gap: −5px` |
     | Digits run width ("250") | 83.5 | 84.5 | +1.0 (1.2 %) | letter-spacing −0.02 em, proportional nums |
     | "$250" run width | 113.0 | 113.0 | 0 | — |
     | "0" stroke | 15 px | 15 px | 0 | weight 700 |
     | Label → digits gap | 17.5 | 17.5 | 0 | — |
     | Action circle diameter | 28 | 28 | 0 | `.hl-action-icon` 28 |
     | Action circle centre y | 156.5 | 156.0 | −0.5 | `--hl-actions-gap: 15px` |
     | Action centres x | 81 / 195 / 309 | 81 / 195 / 309 | 0 | space-around, 8 px side padding |
     | Glyph box (Send arrow) | 12 × 14 | 14 × 14 | +2 / 0 | lucide 20 px, stroke 2.4 (ref glyph is dark; owner asked white) |
     | "Send" cap-height | 9.0 | 9.0 | 0 | 12.5 px / 400 |
     | "Send" baseline y | 190.5 | 190.0 | −0.5 | gap 8 px under the circle |
     | Circle → label gap | 11.0 | 11.0 | 0 | — |
     | "Send" / "Exchange" run width | 27.5 / 53.5 | 28.0 / 53.5 | +0.5 / 0 | letter-spacing −0.2 px |
     | Label stem | 2 px | 2 px | 0 | — |
     | First card top y | 215.0 | 215.0 | 0 | `--hl-card-gap: 5px` |
     | Card side inset / radius | 16 / ≈20 | 16 / 20 | 0 | `--g-radius-card` |

     Fonts (computed in ours): the system stack (`-apple-system` → SF Pro on Apple), balance 47.5/700/−0.95 px, labels 13 and 12.5/400. The reference's "+" next to the balance is left out by owner decision.
7. **Transfer / amount** (ref-08, ref-10):
   - a centred huge amount (56–64 bold) with the currency in hint colour next to it, the fiat line under it;
   - an asset chip "USDT ▾" opens the Select asset sheet (ref-09: a search plus a list of cells);
   - errors are red inline text under the amount ("Insufficient funds.") plus an accent fix link;
   - the native-like full-width keypad: keys 1/3 width, height 52–56, no gaps or rounded white keys, letters under the digits on iOS;
   - the CTA "Choose recipient" / "Continue" at the bottom.
8. **Passcode** (ref-41): a centred title 20, 4–6 dots 14 pt with gap 20, the same full-width keypad, "Forgot passcode?" as an accent link at the bottom.
9. **Exchange** (ref-23 to ref-25): two stacked cards "You pay" / "You receive", each with an asset chip and an amount, a round ↕ swap button overlapping between them, the keypad, the rate line in hint colour, and "Review order" (spinner inside the button while loading).
10. **History / empty** (ref-34, ref-35): skeleton rows in the final shape; the empty state as a centred sticker plus "No history yet" 20 bold plus a 15 hint sentence.
11. **Modals / first-run** (ref-07, ref-15, ref-19, ref-40): a bottom sheet with a sticker or icon, a bold title, 2–3 bullets with icons, a full-width primary button, and a small terms line.

## Process
- Every screen is built NEXT TO its Walt frame: a side-by-side capture at the same scale, then judged for parity (target 90+, 2 judges).
- The kit-guard hook enforces TGUI usage. The theme layer (`src/app/_styles/walt.css` plus small wrappers in `src/shared/ui/walt/*`: `InsetSection`, `SettingsIcon`, `HeroBlock`, `NumberedCell`, `ActionPill`, `AmountDisplay`, `Keypad`) sits on top of TGUI. Screens use only TGUI plus these wrappers.

## 12. Activity / transaction history block (owner request: "make the activity block better looking, inspired by Walt's blocks")
The same block is used on the Home history sheet, the Activity tab and the asset detail:
- **Day groups**: a header OUTSIDE the card ("Today", "Yesterday", "December 3"), 15 pt hint, then ONE inset rounded card (radius 12, margin 16) per day, holding the rows.
- **Row** (height 60–64):
  - left: a 40 pt avatar; the contact photo or initials when known, otherwise a direction glyph circle (↓ received on a green tint, ↑ sent on a neutral tint, ⇄ exchange on an accent tint, a batch stack for payroll), with a small 16 pt token badge (USDT/TRX) at the bottom right;
  - middle: the title 17 (contact name, label, or "TQ5N…HfZo" in medium weight), the subtitle 15 hint ("Received · 14:02", "Sent · fee 3.5 TRX", "Exchange · USDT → TRX");
  - right: the amount 17 semibold tabular ("+120.00 USDT" green, "−25.00 USDT" text_color), and under it a 13 hint fiat line ("$120.00"), or the status chip "Pending" (accent tint) / "Failed" (destructive tint).
- **States**: skeleton rows in the final shape (Walt ref-34); an empty state with a centred sticker, "No transactions yet" 20 bold, the hint "Your transfers will appear here", and a "Receive USDT" button (ref-35).
- **Activity tab extras**: a top SegmentedControl "All · Sent · Received · Exchanges", a search icon in the header, sticky day headers, infinite scroll with a skeleton footer.
- **Tap** → a transaction detail sheet: a big amount, status Timeline (Signed → Broadcast → Confirmed), rows (To/From with copy, Network, Fee, Date, TxID ▸ Tronscan), and actions ("Send again", "Share receipt").
- **Motion**: rows stagger in on first paint (M5); new incoming rows slide in from the top with a highlight fade.

## Open findings to fold into the social rebuild (from the round-4 judges of the stopped ui/social slice)
Full JSON: /private/tmp/claude-501/s/527726672971/scratchpad/judge/r4-A.json and r4-B.json.
- Sheets overflow at 360 on Android: cap the height, keep the header fixed, scroll only the body.
- Check review:
  - warnings BEFORE the "I understand" checkbox;
  - the amount must stay visible when the box is ticked.
- Receipt:
  - add Network fee and Status rows;
  - make the tx hash tappable (explorer or copy);
  - give the sender and the recipient different avatars.
- Request and checkout:
  - a centred hero amount in a card;
  - the shortened address in the system font;
  - fees with a ≈ $ value;
  - no duplicate QR button.
- Copy: no orphan words at 360. claim.html buttons in one style. Pending and denied states for the username permission.
