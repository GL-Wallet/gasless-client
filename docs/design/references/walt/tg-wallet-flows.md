# Telegram Wallet ("Walt", ex. Wallet): flows, patterns, and what Gasless takes

Source: owner's screen recording `rec.mp4` (880x1920, 171.6 s, dark theme, iOS, Telegram 12).
Times below are **video time**. The contact sheets label each tile 1 s later (sheet "31s" = t 30.0).
Reference frames: `out/frames/ref-NN-*.png` (status bar cropped; avatar, deposit addresses, QR and country blurred).
We take patterns and flows only. We do not copy their brand, mascots (duck, gift, trophy), names, colours or illustrations.

Legend: **ADOPT** = take as is (in our words, TGUI parts). **ADAPT** = take the idea and change it for TRON/2 tokens. **SKIP** = not for us.

---

## 1. Timeline map

| t (s) | Screen | Flow |
|---|---|---|
| 0.0–0.5 | Bot chat: welcome GIF + "Welcome to …" text, bot menu button | Entry from bot |
| 0.5–1.1 | Telegram sheet slides up, splash logo, then home skeleton with cached balance and "Updating" | Launch |
| 1.1–3.6 | Full-screen promo "Open … in one tap" + "Add to Home Screen" | Add to home screen (first launch) |
| 3.6–6.3 | Home: avatar (loading), Balance, "Unlock 15% APY · Just one more step" ring, 4 action tiles, promo carousel, Dollars card, Crypto list, floating tab bar | Home |
| 6.3–8.4 | Home scrolled: Crypto list, Explore section, "Transaction history" row | Home scroll |
| 8.8–12.0 | Tabs: Trade (search, products, heatmap), Earn (APY grid, Active/Ended segment) | Tab bar |
| 12.0–19.3 | Rewards tab: first-run modal ("Earn points and redeem them…", 2 bullets, Continue, Terms line), then Rewards page | First-run explainer |
| 19.3–27.5 | Transfer: amount-first with keypad, "Earn up to $50" referral hint, asset chip "Transfer Gram ▾", "Select asset" sheet, "Insufficient funds." in red, "Get USDT" link, "Choose Recipient…" disabled | Send |
| 27.5–31.0 | Home → Deposit → "Buy crypto" (Cash: P2P Express/Market; Crypto: Stablecoins/Crypto deposit; foreign card row) | Deposit / buy |
| 31.0–32.4 | "Choose token to deposit" (USDT/USDC) with info strip, then "Choose USDT network" (TON, Tron, Ethereum, Solana, BNB) with warning strip | Network picker |
| 32.4–34.9 | Skeleton in final shape, then "Mind the source" modal with "Don't show again" + "Got it" | Receive pre-warning |
| 34.9–39.0 | "Your Dollar address": badge icon (token + network), warning, address card, "Copy address" + QR button, Network/Min deposit/Est. arrival rows, "Important to know" bullets, toast "Address is copied to clipboard." | Receive address |
| 39.0–48.9 | USDC path: network list, "Send USDC ERC20 / Receive USDT", conversion-rate modal with tier table, Rate/Min/Max/Arrival rows, "Frequently asked" rows | Cross-asset receive |
| 48.9–51.0 | "What is P2P Express?" 3-step intro carousel (Next, terms line) | Feature intro |
| 51.0–52.1 | Crypto deposit: search + Popular / All token list | Asset search |
| 52.1–56.8 | Tron network → address page → QR toggle (card expands, QR replaces the address row) | Receive QR |
| 57.0–72.0 | Exchange: "You pay / You receive", swap ↕ button, keypad, tooltip "Buy with 0 fees on P2P market", red "Insufficient funds.", rate line, "Review order" with spinner | Exchange |
| 72.0–81.3 | Referral: hero, "Share link" + copy, "How it works" numbered steps, "Join competition", "Frequently asked", Terms link | Referral |
| 81.9–84.4 | "Portfolio analytics" empty: value 0.00, flat line, "No data available.", 1W/1M/1Y/All | Empty state (chart) |
| 84.4–87.5 | "Finish setup to unlock 15% APY": 75% ring, "Remaining steps" checklist (3 done, 1 to go) | Onboarding checklist |
| 87.5–96.7 | Earn product promo (benefits list, Start earning, Terms line) and product page (Balance/APY, Deposit/Withdraw, Campaign details, About asset, FAQ) | Earn |
| 96.7–103.3 | Asset detail "Dollars": price, chart, 1D…All, "This asset is on the … Blockchain", "Your portfolio", sticky Deposit/Transfer/⋯ bar; second asset with "Buy" | Asset detail |
| 103.3–106.9 | Home Explore → "Transaction history" → skeleton → "No History Yet / Once you start making transactions, they will appear here." with animated sticker | History + empty |
| 107.0–110.7 | Home; tap the balance → digits dissolve into particles (also the row amounts) | Hide balance |
| 110.7–114.0 | Reveal; header ⋯ → Telegram menu (Settings, Share, Reload Page, Add to Home Screen, Terms, Privacy) | ⋯ menu |
| 114.0–131.5 | Settings: profile header [EXCLUDED, personal data], "Open … in one tap" card (Add to Home Screen / Hide), General settings rows with values, Identification level (segmented levels + limits), Tier modal, passcode entry | Settings |
| 131.5–143.9 | Notifications (category rows with On), Language list (native name + English name), back to Settings [profile visible again, EXCLUDED] | Settings sub-pages |
| 143.9–150.0 | Home: promo carousel paging | Carousel |
| 150.0–155.5 | Competition intro modal and page (rank, prize, XP, tasks) | Gamification |
| 155.5–168.4 | Settings [EXCLUDED], Home, Transfer again, Select asset sheet | Repeat |
| 168.4–171.6 | Close mini app, back to bot chat | Exit |

Not shown in the recording: completed send, confirm screen, tx detail with data (history was empty), seed backup, error states, light theme.

---

## 2. Flows

### 2.1 Home (ref-04-home, ref-03-home-updating-skeleton, ref-05-home-explore)
- **Pattern.** Top: avatar left, 2 icon buttons right (promo, analytics). Small "Balance" label, then a big fiat number with a grey currency sign and smaller decimals. Under it one progress row ("Unlock … · Just one more step" with a % ring). Then 4 equal action tiles (icon + label in a rounded tile). Then a dismissible promo carousel, then the stablecoin card on its own, then a "Crypto" section with "Total" in the header. Each asset row: icon, name, subtitle "TICKER · unit price", fiat value right. Explore section and a "Transaction history" row at the bottom. On launch, the cached balance shows with a small "Updating" label above it, and the rest is skeletons.
- **Why it works.** Visibility of system status (the "Updating" label instead of a blank state). Recognition over recall (unit price in the subtitle explains the value). One progress row is the nudge, and it does not compete with the balance. Splitting the stablecoin from "Crypto" matches the user's mental model: dollars vs. speculative assets.
- **Gasless.** ADAPT.
  - Keep our 3 round actions (Send, Receive, Exchange). Four tiles only pay off with 4 equal jobs. Our 4th job (Get TRX) lives in Exchange.
  - ADOPT the "Updating" label over a cached balance (no skeleton for the number after the first launch).
  - ADOPT the subtitle "250.5 USDT · $1.00" style on asset rows. For TRX it shows the price, so the $ value is clear.
  - ADOPT a single progress row for setup (see 2.15) in place of the lone "Use biometrics" toggle.
  - SKIP promo carousels, the avatar and the analytics button. We have 2 tokens and no portfolio story.
- **Mapping.** `WalletHome.tsx`: `BalanceHeadline` gets an `updating` prop (Caption "Updating…" + `Spinner size="s"` above the number). Asset rows: `Section` + `Cell before={<Avatar size={48}/>} subtitle="250.5 USDT · $1.00" after={<Amount/>}`. The setup row is a `Cell` with a ring `before` and `Navigation`. The history sheet stays.

### 2.2 Tab bar (ref-06-tab-earn)
- **Pattern.** A floating capsule tab bar (4 tabs), with the active tab on a pill highlight. Switching is an instant cut. Each tab keeps its own scroll.
- **Why it works.** Top-level destinations are always one tap away. The instant switch feels native (iOS tab bars do not slide).
- **Gasless.** SKIP for now; ADAPT later. With Send/Receive/Exchange on home and settings in the header, a tab bar adds chrome without new places to go. Revisit when Batch (payroll) and Rewards (referral) become daily destinations: then use 3 tabs (Wallet, Payroll, Rewards).
- **Mapping.** If added later, use TGUI `Tabbar` + `Tabbar.Item`, an instant switch (no View Transition), and keep the BottomButton hidden on tab roots.

### 2.3 Actions row
- **Pattern.** Tiles in an equal-width grid: accent icon over a label, on the section surface. Each action opens a full page, not a sheet.
- **Why it works.** Big targets (Fitts). Labels remove icon guessing. Pages, unlike sheets, leave room for the warnings and info rows that money flows need.
- **Gasless.** ADOPT "every action is a page" for Receive (today it is a Modal sheet). Keep our round-action look (Telegram Wallet's own older style, already in the skill).
- **Mapping.** `RoundAction` stays. Receive: `WalletReceiveDrawer.tsx` becomes the content of `pages/(wallet)/receive/ReceivePage.tsx`, pushed with `navigateForward`.

### 2.4 Deposit / buy (ref-11-deposit-methods, ref-21-p2p-intro)
- **Pattern.** A "Buy crypto" page grouped by method type (Cash / Crypto), each row with a 2-part subtitle ("Zero fees · For beginners"). A last row covers the edge case ("You can buy crypto with a foreign card."). The first use of a complex method shows a 3-step intro carousel.
- **Why it works.** Choosing by method fits the user's real question ("how do I get money in?"). Subtitles set expectations (fees, level).
- **Gasless.** ADAPT. We have no fiat on-ramp. Our "Receive" page can still open with 2 rows: "From another wallet or exchange" (address) and, later, "Connect a wallet" (TronLink/WalletConnect pull). SKIP the P2P intros.
- **Mapping.** Later, `ReceivePage`: `Section header="Add funds"` with 2 `Cell`s (`subtitle` = one line each). Until connect-wallet ships, skip the chooser and go straight to the address.

### 2.5 Network picker (ref-12-choose-token, ref-13-choose-network)
- **Pattern.** Token list, then network list. Each network row: logo, name, standard as subtitle ("Tron · TRC20"). A neutral strip on top: "Make sure to choose the correct network. The wrong network may result in lost tokens."
- **Why it works.** It forces a conscious choice at the most error-prone point (error prevention). Showing the standard (TRC20) as a subtitle helps people who copy instructions from exchanges.
- **Gasless.** SKIP the picker (TRON only). ADOPT the idea that the network is **always visible** and named with its standard where people cross-check: an info row "Network · TRON (TRC-20)" on Receive and on Send confirm. It also helps exchange users who must pick "TRC20" on *their* side.
- **Mapping.** `Cell` (no Navigation) `after="TRON (TRC-20)"`, inside the Receive info `Section`.

### 2.6 Receive address screen (ref-16-receive-address, ref-17-copied-toast, ref-18-receive-qr, ref-15-mind-the-source, ref-20-receive-faq)
- **Pattern.**
  1. A skeleton in the page's final shape (about 0.5 s).
  2. On first visit, an optional risk modal ("Mind the source", a checkbox "Don't show again", "Got it").
  3. Hero: the token icon with a network badge at the bottom right, title "Your Dollar address", a two-line warning with the token and network in **bold** ("Send only **USDT** in **Tron Network**. Otherwise you might lose your funds.").
  4. An address card: the full address in monospace on 2 lines, centred; a filled "Copy address" button plus a square QR toggle button. The QR toggle expands the same card to show the QR (the address moves under it). The QR is not a separate screen.
  5. Info rows: Network · Tron (TRC20) ›, Min deposit · 0.01 USDT, Est. arrival time · Up to 1 minute.
  6. "Important to know": a bulleted list of 3 risks (sanctioned sources, NFTs lost, double-check the address).
  7. Copy feedback: a bottom pill toast with an icon, "Address is copied to clipboard."
  8. Cross-asset: "Send USDC ERC20 / Receive USDT", plus Rate / Min / Max / Arrival rows and FAQ rows.
- **Why it works.** Error prevention plus match with the real world. The warning names the exact token and network in bold, right under the title. Copy is the primary action because most deposits come from exchanges (paste, not scan). The QR toggle keeps one place for both. Min deposit and arrival time answer the two tickets people actually file ("I sent it, where is it?").
- **Gasless.** ADOPT nearly all of it:
  - a page instead of a sheet;
  - the token+network badge;
  - the bold warning;
  - Copy as primary, QR as a toggle;
  - info rows: Network, Min deposit (if we have one; otherwise skip the row), Arrival "Usually under a minute" (measured; copy.md allows that phrase only where it is measured);
  - "Important to know" with our 3 risks;
  - the toast.

  ADAPT the title: "Your USDT address" / "Your TRON address". One address takes both tokens, so the page has a USDT|TRX `SegmentedControl` that changes only the icon and the warning. SKIP "Mind the source" as a modal; put the same risk in "Important to know".
- **Mapping.** `ReceivePage.tsx`: `Placeholder`-like hero (custom: `Avatar size={96}` + 32 px TRON badge), `Text` warning with `<b>`. Address card: `Section` with a monospace `Text`, then a row with `Button mode="filled" stretched` "Copy address" and `IconButton mode="bezeled" size="l"` (QR icon). The QR is in a white rounded box revealed in the same card with `SPRING.layout`. Info: `Section` of `Cell`s with `after`. Risks: `Section header="Important to know"` with `Cell multiline` bullets, or `Banner type="section"`. Toast: `toaster.tsx` "Address copied" + `haptic.notify('success')`.

### 2.7 Asset detail (ref-32-asset-detail, ref-33-asset-detail-notes)
- **Pattern.** Push to a skeleton first (icon circle, title bars, a grey sine-wave chart placeholder), then the content. The header row: icon, a chip "Earn 9% APY" right. Name + "☆ Watch", price, change. Chart with 1D/1W/1M/1Y/All. A row "This asset is on the TON Blockchain ›". "Your portfolio" card. A **sticky bottom bar** with 2 filled pills (Deposit, Transfer) + ⋯.
- **Why it works.** A skeleton shaped like the chart prevents layout jump. The sticky bar keeps the 2 main actions reachable after scrolling. The network row answers "where is this?".
- **Gasless.** ADAPT. A USDT chart is noise (a stablecoin); no chart for USDT. For TRX, a small 1D/1W/1M price chart is optional (Later). ADOPT the network row ("On the TRON network ›" opens explorer/what-is). ADOPT the skeleton in the final shape. Keep the round actions instead of a sticky bar (the bar would be a second primary-action system).
- **Mapping.** `AssetDetail.tsx`: add `Cell before={<TronIcon/>} after={<Navigation/>}` "On the TRON network". Skeleton shapes in `skeleton.tsx`.

### 2.8 History and tx detail (ref-34-history-skeleton, ref-35-history-empty)
- **Pattern.** "Transaction history" is a page with a section header, skeleton rows (circle + 2 bars + right bar) inside one card. Empty: an animated sticker, "No History Yet", one sentence, **no action button**, in the same card.
- **Why it works.** The skeleton shows the shape of what is coming. The empty state sits in the card, so the page does not jump when data arrives.
- **Gasless.** ADAPT. Keep our history sheet on home. ADOPT the skeleton rows in one card and the empty state *inside the card*. Unlike them, we add one action ("Receive USDT"): our empty user has nothing to do until funds arrive. Tx detail was not shown. Keep our Modal plan, with rows To/From, Amount, Fee (TRX), Status, Date, "View on Tronscan".
- **Mapping.** `HistorySheet` and the empty state: `Placeholder header="No transactions yet" description="Receive USDT to get started." action={<Button size="m" mode="bezeled">Receive</Button>}` with a 64 px static icon (no mascot).

### 2.9 Send / transfer (ref-08-transfer-keypad, ref-09-select-asset-sheet, ref-10-transfer-insufficient)
- **Pattern.** **Amount first.**
  1. Huge "0 USDT" with a caret; under it the fiat conversion "1 USDT ≈ 45.05 UAH ⇅" (tap to swap units); then "⊕ Get USDT".
  2. A chip "Transfer Dollars ▾" opens a "Select asset" sheet (radio-like cards with balances, Confirm).
  3. A disabled "Choose Recipient…" button.
  4. A custom keypad slides up from the bottom.
  5. An over-balance amount turns the line into red "Insufficient funds." and shows "Get USDT" as the fix.
  6. A top banner sells referral ("Earn up to $50 · If the recipient is new…, you'll both get a bonus").
- **Why it works.** One decision per step (amount, then recipient). The error sits next to the field, with a way out (Get USDT). The custom keypad avoids the OS keyboard jump in a WebView. The unit swap answers "how much is this in my money?".
- **Gasless.** ADAPT.
  - Keep one form, but put **the amount first** (hero input, 44–56 px) and the recipient second.
  - Show the inline error with a fix link:
    - "Not enough USDT" + "Receive USDT" link;
    - "Not enough TRX for the fee" + "Get TRX" link.
  - The fee row is visible before Continue: "Network fee · 3.6 TRX (about $1)".
  - Asset switch: `SegmentedControl` USDT | TRX (2 tokens; no sheet needed).
  - SKIP the custom keypad for now (TGUI `Input inputMode="decimal"` is enough; revisit if keyboard jumps hurt).
  - Later, a referral hint on Send: ADOPT for @username sends ("Invite them: you both get …").
- **Mapping.** `WalletTransferForm.tsx`: amount block (custom `FlowAmount` input) → `Input header="To"` with paste + QR `IconButton`s → fee `Section`. The BottomButton is "Continue" and stays disabled with the reason inline. Rename "Available withdraw" to "Available".

### 2.10 Exchange (ref-23-exchange-empty, ref-24-exchange-review-loading, ref-25-exchange-insufficient)
- **Pattern.**
  - Two stacked blocks, "You pay" (with "Deposit · 0 USDT" balance link right) and "You receive", each with a big number and a ticker. A small ↕ swap button on the divider.
  - The rate line "1 GRAM ≈ 0.86 USDT" above the button.
  - "Review order" is disabled until valid; a spinner shows inside the button while quoting.
  - Red number + "Insufficient funds." when over balance.
  - A one-time tooltip bubble ("Buy with 0 fees on P2P market").
- **Why it works.** You see both sides at once. The balance shortcut sits where you need it. Review before execute. Loading stays inside the button, so nothing jumps.
- **Gasless.** ADOPT for "Get TRX". Rate and fee rows and a confirm drawer already exist in `WalletExchangeForm.tsx`; the gap is layout and copy:
  - "You pay · USDT" / "You get · TRX" blocks;
  - the balance as a tappable "Max" link;
  - the rate line ("1 USDT ≈ 3.6 TRX") plus a fee row in the same block;
  - "Review" → confirm `Modal`.

  SKIP the swap ↕ (one direction only) and the tooltip upsell.
- **Mapping.** `WalletExchangeForm.tsx`: 2 `Section`s with a custom amount input; `Cell` rate + fee; BottomButton "Review" with `showProgress` while quoting.

### 2.11 Earn (ref-30-earn-promo, ref-31-earn-detail, ref-06-tab-earn)
- **Pattern.** A promo hero, a benefits list with icon rows ("Credited daily", "No fees", "No lockup period"), a Terms line under the CTA. The product page has a Balance/APY card, Deposit/Withdraw, "Campaign details" (min/max), "About asset", "Frequently asked".
- **Why it works.** The benefits list answers objections before the CTA. The FAQ rows on the same page cut support tickets.
- **Gasless.** SKIP Earn. ADOPT the **benefits list + Terms line + FAQ rows** structure for the Referral and Payroll (batch) intro pages.
- **Mapping.** `Section` with `Cell before={<Icon/>}` rows (no chevrons) → `Button filled` → `Caption` "By continuing you agree to the Terms". FAQ: `Section header="Questions"` with `Cell` + `Navigation` that opens a `Modal`.

### 2.12 Referral (ref-26-referral, ref-27-referral-faq)
- **Pattern.** Hero: "Earn up to $50 for inviting a friend" + one line on what you get, a white "Share link" button + copy icon button. "How it works" numbered rows (1, 2, gift icon on the last). Join competition. "Frequently asked" (3 questions). Terms link.
- **Why it works.** A concrete reward in the title. Numbered steps make the conditions scannable. Share is primary; copy is secondary.
- **Gasless.** ADOPT the structure on `ReferralPage.tsx`. Hero title with our real reward, "Share link" (Telegram `shareURL` / inline query) filled + copy `IconButton`, numbered "How it works" steps, a FAQ (3 rows), Terms. SKIP the competition.
- **Mapping.** `Section header="How it works"` with `Cell before={<Avatar size={28}>1</Avatar>}`. Share: `Button mode="filled" stretched` + `IconButton mode="bezeled"`.

### 2.13 Settings (ref-38-settings, ref-39-identification, ref-41-passcode, ref-42-notifications, ref-43-language)
- **Pattern.**
  - Grouped sections with coloured square icons (iOS Settings style): General (Notifications, Passcode & Face ID **On**, Language **English**, Default currency **UAH**), Account (level, tier), Support (Contact Support, FAQ, News), links (User Agreement, Privacy Policy), then a small legal footer.
  - Current values appear in `after`.
  - Notifications: categories with a subtitle and "On"; a footer says "Notifications about transactions and security will always be delivered."
  - Language: native name + English name.
  - Passcode: 4 dots, round keys, "Forgot passcode?" link.
- **Why it works.** Current values visible without opening a row (visibility of status). The footer explains what you cannot turn off (sets expectations). Coloured icons speed scanning.
- **Gasless.** ADOPT the rest. Our `AppSettingsItems.tsx` already uses grouped inset Sections with icons, a security footer and a destructive last Section. Add the following in `AppSettingsPage.tsx`:
  - Values in `after`. Section 1 holds Notifications, Passcode & biometrics (On), Language (English), Currency (USD).
  - Section 2 holds Backup seed phrase, Connected wallets (later).
  - Section 3 holds Support (Contact support → bot, FAQ, News channel).
  - Section 4 holds Terms, Privacy.
  - A destructive "Delete wallet from this device" sits last.
  - The notifications page gets the "always delivered" footer.
- **Mapping.** `List` > `Section` > `Cell before={<IconTile color="…"/>} after="On" ` + `Navigation`. `Section footer`. Icon tiles: 28 px rounded-[7px] with theme-safe fills (a wrapper; no hex in components: map to `ds-*` tokens).

### 2.14 ⋯ menu (ref-37-more-menu)
- **Pattern.** Telegram's own header ⋯ menu: Settings, Share, Reload Page, Add to Home Screen, Terms of Use, Privacy Policy. It morphs out of the ⋯ button (native).
- **Why it works.** Standard place, native feel, no custom UI.
- **Gasless.** ADOPT through the platform. Already done: the **SettingsButton** is mounted and shown (`shared/lib/telegram/init.ts`) and routed to settings (`app/_configs/MiniAppConfig.tsx`). Remaining: set the Terms/Privacy URLs in BotFather. Do not build our own ⋯ menu.
- **Mapping.** No code change. Consider using `navigateForward` instead of a plain `navigate` in the handler, so the push motion is consistent.

### 2.15 Hide balance (ref-36-hide-balance)
- **Pattern.** Tap the balance: the digits dissolve into a block of moving particles (Telegram spoiler), the same footprint, no layout shift. Row amounts hide too. Tap again to reveal. The state persists.
- **Why it works.** Privacy in public with one tap. Particles say "hidden" better than "••••" and keep the layout.
- **Gasless.** ADOPT. TGUI ships `Spoiler` (the same particle look). Hide the home balance, the asset row amounts and the asset detail headline. Store the flag in CloudStorage/localStorage.
- **Mapping.** `BalanceHeadline`, `Amount`: `hidden` prop → `<Spoiler visible={!hidden}>`. Tap target: the whole balance block, `haptic.selection()`. The setting also appears in Settings ("Hide balance on launch").

### 2.16 Add to home screen (ref-02-add-to-home-promo)
- **Pattern.** On first launch, a full-screen promo (looping phone mock) "Open … in one tap" + filled "Add to Home Screen". Later, a dismissible card at the top of Settings ("Add to Home Screen" / "Hide"). Also in the ⋯ menu.
- **Why it works.** It asks at the moment of highest intent, then keeps a quiet second chance.
- **Gasless.** ADAPT. Not on first launch (onboarding is already long: wallet, PIN, seed). Ask after the **first successful receive or send** (value proven), as a card on home or the result page. Keep the Settings card. Use `addToHomeScreen()` and `checkHomeScreenStatus()` (SDK); hide when already added or unsupported.
- **Mapping.** `Banner` or `Section` with `Cell` + 2 `ButtonCell`s ("Add to Home Screen", "Hide"), placed in `TransactionResultPage.tsx` (success) and `AppSettingsPage.tsx`.

### 2.17 Onboarding (ref-01-bot-welcome, ref-29-setup-checklist, ref-07-rewards-firstrun-modal)
- **Pattern.**
  - The bot welcome message holds a GIF, a value line, 2 emoji bullets and a menu button to open the app.
  - In-app, a "Finish setup" row on home with a % ring opens a checklist page (done steps greyed with green checks, the next step with a chevron, a primary CTA).
  - First visit of a feature: a modal with an icon, title, 2 icon bullets, Continue, and a Terms line.
- **Why it works.** Goal-gradient (75% done pulls you to finish). The checklist shows what is left. First-run modals explain once, then get out of the way.
- **Gasless.** ADOPT the checklist: steps "Wallet created", "Passcode set", "Seed phrase backed up", "Biometrics on", "First USDT received". The ring sits on home until done, then disappears. ADOPT the first-run modal for Payroll and Get TRX (one time each). ADAPT the bot welcome: a value line ("Send USDT from your own address. Fee about $1 in TRX.") + "Open wallet" button.
- **Mapping.** New `widgets/home/HomeFinishSetup.tsx` content: a ring `Cell` → setup page `List` with `Cell before={<CheckCircle/>}` rows. First-run: `Modal` + `Placeholder` + `Button filled` + `Caption`.

### 2.18 Empty states (ref-28-portfolio-empty, ref-35-history-empty, ref-14-receive-skeleton)
- **Pattern.** Empty states stay inside the component that will hold data (card, chart): the chart shows a flat line + "No data available.", and the history card shows a sticker + title + sentence. Loading always uses skeletons in the final shape, never spinners for pages.
- **Why it works.** No layout jump. The user learns where the data will appear.
- **Gasless.** ADOPT ("empty in place"), plus one action where there is a next step (Receive).
- **Mapping.** The `Placeholder` sits inside the `Section`/sheet, not full page. The skeleton list from `skeleton.tsx` mirrors the `Cell` geometry (48 px circle, 2 bars, right bar).

### 2.19 Smaller patterns worth taking
- **Info strip on top of choice pages** ("Your deposit will be credited as Dollars (USDT).") is a neutral `Banner`. Use it on Exchange: "You'll get TRX in this wallet."
- **"Don't show again"** on one-time warnings: use it for the "TRX needed for fee" notice once the user understands it.
- **Terms line under CTAs** (`Caption`, hint colour, link): use it on referral, payroll and connect-wallet.
- **Disabled-but-visible next step** ("Choose Recipient…" greyed): shows what comes next. TGUI `Button disabled`.
- **Unit swap ⇅ next to the conversion line**: Later, for showing the amount in USD.
