# Gap analysis: our TGUI prototype vs Telegram Wallet patterns

Compared: `proto-design/sheet-tgui-{dark,light}.png` (Home, Asset USDT, Receive sheet, Result) plus `after-06/07-send-*.png` (Send), against the recording.
Side-by-sides: `out/frames/compare-1-home.png` … `compare-5-setup.png`.
Paths are relative to `/Users/deux/Projects/React/work/gaslesswallet-wt/feat-tgui/src/`.

**Ranking:** impact on **trust** (fewer lost funds, fewer "where is my money" tickets, honest fees), then **conversion** (install → first deposit → first send), divided by effort.
**Effort:** S ≤ 0.5 day, M 1–3 days, L > 3 days.

## What we already do as well or better
- The hero balance with a grey "$" and bold digits, and the round actions: the same hierarchy as Wallet's older design, cleaner than their 4 tiles.
- History on home (they hide it behind Explore → Transaction history, which takes 2 taps).
- Address avatars and signed, coloured amounts in history rows.
- Theme params only: our dark matches Telegram dark exactly.

## Top 15

| # | Improvement | Their reference | Our gap today | Trust | Conv. | Effort | Files / screens |
|---|---|---|---|---|---|---|---|
| 1 | **Fee shown in TRX, up front, with "not enough TRX → Get TRX" before confirm** | Info rows + inline "Insufficient funds" + "Get USDT" (ref-10, ref-25) | The fee row says "Enter an address" or shows a grey pill; "Available withdraw 0 USDT" with Send enabled; the skill says "paid in USDT" | ★★★ | ★★★ | M | `features/wallet-actions/transfer/ui/WalletTransferForm.tsx`, `model/useFeeRange.ts`, `TrxPurchaseLink.tsx`, `widgets/home/TrxNeededNotice.tsx`; skill `copy.md`, `templates.md` |
| 2 | **Receive becomes a page with the full safety kit**: token+TRON badge, bold network warning, Copy primary, QR toggle, Network/Arrival rows, "Important to know" | ref-16, ref-17, ref-18 | A modal sheet with a big QR first, a plain warning, the address in a small field, and "Close" as the biggest button | ★★★ | ★★ | M | `pages/(wallet)/receive/ReceivePage.tsx`, `features/wallet-actions/ui/WalletReceiveDrawer.tsx` (retire or reuse its body), `widgets/wallet-home/ui/WalletHome.tsx` (Receive → `navigateForward`) |
| 3 | **Inline amount validation with a fix link** ("Not enough USDT" + Receive; "Not enough TRX for the fee" + Get TRX); Continue disabled with the reason | ref-10, ref-25 | Send is enabled with 0 available; the error arrives only after submit (support tickets C1/C8/C10) | ★★★ | ★★ | S | `WalletTransferForm.tsx`, `WalletExchangeForm.tsx` |
| 4 | **Amount-first send layout** (hero amount ≈ $ line, then recipient, then fee) and a USDT/TRX `SegmentedControl` | ref-08 | The form opens with the address; the amount is a small field with MAX + a token dropdown | ★★ | ★★★ | M | `WalletTransferForm.tsx`, `transfer/ui/TokenPicker.tsx` |
| 5 | **"Updating…" over a cached balance** instead of a skeleton on every launch | ref-03 | The skeleton or the number pops after the fetch; no freshness signal | ★★ | ★★ | S | `widgets/wallet-home/ui/shared.tsx` (`BalanceHeadline`), `widgets/wallet-home/model.ts` (cache + `isFetching`) |
| 6 | **Finish-setup ring + checklist** (backup seed, passcode, biometrics, first deposit) | ref-29 | A single "Use biometrics" toggle under "FINISH SETTING UP"; no seed-backup nudge (the biggest self-custody risk) | ★★★ | ★★ | M | `widgets/home/HomeFinishSetup.tsx`, new setup route in `shared/constants/routes.ts`, `app/_routes/index.tsx` |
| 7 | **Hide balance with TGUI `Spoiler`** (tap the balance; rows too; persisted) | ref-36 | None | ★★ | ★ | S | `widgets/wallet-home/ui/shared.tsx`, `shared/ui/amount.tsx`, `entities/app-settings/model/store.ts` |
| 8 | **Skeletons in final shape everywhere + empty state inside the card with one action** | ref-14, ref-34, ref-35 | Home has skeletons; receive, history-on-asset, referral and batch use spinners or blank states | ★★ | ★★ | S | `shared/ui/skeleton.tsx`, `widgets/home/HomeEmptyState.tsx`, `AssetDetail.tsx`, `ReferralPage.tsx`, `pages/Batch/*` |
| 9 | **Settings: current values in `after`** (Language "English", Currency "USD", Passcode "On"), a **Support** group (Contact support, FAQ, News channel), Terms/Privacy links, and a notifications footer ("always delivered") | ref-38, ref-42 | Already grouped inset Sections with icons, a security footer and a destructive last section (good). Missing: values in `after`, a Support group, legal links | ★ | ★ | S | `features/app-settings/ui/AppSettingsItems.tsx`, `LanguageDrawer.tsx`, `features/notifications/*` |
| 10 | **Result page shows what happened**: success/pending/failed variants with amount, recipient (short), fee in TRX, "View on Tronscan"; confetti only when confirmed on chain; Add to Home Screen card after the first success | (they have no result in the recording; follows our own template + Wallet's info-row style) | "Transaction submitted" in blue text + confetti + Share; no amount, recipient or status; confetti fires before on-chain confirmation | ★★★ | ★ | S | `pages/(wallet)/(transaction)/TransactionResultPage.tsx`, `shared/lib/celebrate.ts` |
| 11 | **Faster, flatter navigation motion**: 160 ms crossfade push/pop, instant tab/segment, no list stagger, sheet backdrop 120 ms | motion §1 | 320 ms slide push, 180 ms segment crossfade, 30 ms stagger on lists | ★ | ★★ | S | `shared/lib/motion.ts`, View Transition CSS in `app/_styles/globals.css`, skill `motion.md` |
| 12 | **Copy toast pattern** (bottom pill, icon, "Address copied", 2.5 s) + success haptic on every copy | ref-17 | Inconsistent toasts (react-hot-toast top) | ★★ | ★ | S | `shared/ui/toaster.tsx` |
| 13 | **Referral page structure**: concrete reward title, Share filled + copy icon, numbered "How it works", FAQ, Terms line | ref-26, ref-27 | Cards + list without steps or FAQ | ★ | ★★ | M | `pages/(app)/(referral)/ReferralPage.tsx`, `features/referral/ui/*` |
| 14 | **Get TRX as two blocks, "You pay · USDT" / "You get · TRX"**, with a tappable balance (Max), the strip "You'll get TRX in this wallet.", a rate line rounded for people ("1 USDT ≈ 3.6 TRX", not 4 decimals), the BottomButton "Review" → the existing confirm drawer with the amount in the button | ref-23, ref-24 | Rate and fee rows already exist (`InfoRow`) and a `TransactionDrawer` confirm exists. The gap is layout and copy: label "Estimated Fee:", rate `toFixed(4)`, no "You get" hero | ★★ | ★★ | S | `features/wallet-actions/exchange/ui/WalletExchangeForm.tsx`, `pages/(wallet)/actions/WalletExchangePage.tsx` |
| 15 | **Add to Home Screen prompt after the first successful transaction** (+ the Settings card) | ref-02 | None | ★ | ★★ | S | `pages/(wallet)/(transaction)/TransactionResultPage.tsx`, `AppSettingsPage.tsx`, SDK `addToHomeScreen` / `checkHomeScreenStatus` |

## Also noticed (not in the top 15)
- Already done, keep it: the Telegram **SettingsButton** (⋯ menu → Settings) is mounted and shown in `shared/lib/telegram/init.ts` and routed in `app/_configs/MiniAppConfig.tsx`. Remaining: set Terms/Privacy URLs in BotFather so the ⋯ menu shows them.
- The toaster is `position="top-center"` (`shared/ui/toaster.tsx`). Wallet uses a bottom pill (#12).
- The history header "transaction history" is lowercase in the prototype. The skill and Wallet use "Transaction history" (S).
- The asset detail for USDT shows "$250.50" + "250.5 USDT". Wallet adds the network row "On the … network ›". Add "On the TRON network" (S, `AssetDetail.tsx`).
- The "Wallet 1 ▾" chip is useful for multi-wallet. Wallet puts the avatar there. Keep ours.

## Suggested order (2 sprints)
1. **Trust batch (S/M):** #1, #3, #2, #10, #12. This cuts lost-funds and fee tickets.
2. **Speed & polish (S):** #5, #8, #11, #7, #9.
3. **Activation (M):** #6, #4, #14.
4. **Growth (M/S):** #13, #15.
