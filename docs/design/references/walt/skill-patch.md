# Proposed patch for `.claude/skills/gasless-ui/`, from the Telegram Wallet recording review

For the TGUI agent to apply. Base: the files as read on 2026-12-04 (`SKILL.md`, `components.md`, `templates.md`, `motion.md`, `copy.md`, `tokens.md`, `checklist.md`).
Evidence: `tg-wallet-flows.md`, `motion.md`, `copy-patterns.md`, `gap-analysis.md` in this folder.

> **Blocker, owner decision:** the fee model. The skill says "Fee about $1, paid in USDT. No TRX needed." The brief for this review says the fee is **paid in TRX** (about $1; 1.1 TRX to a new address). Patch 1 assumes TRX. If the owner confirms USDT instead, skip Patch 1 and keep the rest.

---

## Patch 1: `copy.md` (fee honesty)

```diff
 ## Positioning (say it the same way everywhere)
 - Your own address: "Your own TRON address. Only you have the keys."
-- Fee: "Fee about $1, paid in USDT. No TRX needed."
+- Fee: "Fee about $1, paid in TRX."
+- Fee row format: TRX amount first, USD in brackets: "Network fee · 3.6 TRX (about $1)".
+  A TRX send to a never-used address: "Network fee · 1.1 TRX (new address)".
+- Never add USDT and TRX into one total. Confirm shows "Total · 120 USDT + 3.6 TRX fee".
+- If the wallet lacks TRX for the fee, say so on the form (before Confirm) and link "Get TRX".
 Never promise "free", "zero fees" or "instant". Say "usually under a minute" only where it is measured.
```

```diff
 10. Do not blame the user. Do not use exclamation marks (write "Sent", not "Sent!").
 11. All strings go through i18next `t('key', 'Default')`.
+12. Name the token and the amount in errors: "Not enough TRX for the fee. You need 3.6 TRX." Pair every
+    blocking error with its fix as a link: Receive USDT / Get TRX.
+13. Warnings name the exact token and network in bold: "Send only **USDT** on the **TRON network (TRC-20)**."
+14. "Got it" is allowed for one-time acknowledgements (risk notices). Still never "OK".
+15. Empty states: what will appear + one action. "No transactions yet" / "Your sends and deposits will
+    show up here." + "Receive USDT". Sentence case, never Title Case.
```

```diff
 | Place | Text |
 |---|---|
 | Home balance label | Total balance |
+| Home balance, refreshing | Updating… (Caption above the cached number) |
+| Balance hidden (a11y) | Balance hidden. Tap to show. |
 | Round actions | Send · Receive · Exchange · Buy (TRX only) |
 | History header | Transaction history |
-| History empty | No transactions yet |
-| Receive warning | Send only USDT or TRX on the TRON network |
+| History empty | No transactions yet · Your sends and deposits will show up here. · [Receive USDT] |
+| Receive title | Your USDT address / Your TRON address |
+| Receive warning | Send only **USDT** on the **TRON network (TRC-20)**. Other tokens or networks will be lost. |
+| Receive rows | Network · TRON (TRC-20) / Arrives in · Usually under a minute (only if measured) |
+| Receive risks header | Important to know |
 | Copy toast | Address copied |
 | Result success | Sent |
 | Result pending | Transaction submitted |
-| Fee row | Network fee · about $1 |
+| Fee row | Network fee · {trx} TRX (about ${usd}) |
+| Not enough token | Not enough {token}. [Receive {token}] |
+| Not enough fee | Not enough TRX for the fee. You need {trx} TRX. [Get TRX] |
+| Exchange strip | You'll get TRX in this wallet. |
+| Setup row | Finish setup · {count} steps left |
+| Terms line under CTA | By continuing, you agree to the Terms. |
+| Add to home | Open Gasless in one tap · Add it to your home screen. · [Add to Home Screen] [Hide] |
```

Full en/ru/uk string set: `copy-patterns.md` §2–3.

---

## Patch 2: `templates.md`

### 2a. Home: replace items 2 and 5, and the loading line
```diff
-2. "Total balance" (Subheadline 2), then `BalanceHeadline` 56 px: grey "$", bold number, NumberFlow.
+2. "Total balance" (Subheadline 2), then `BalanceHeadline` 56 px: grey "$", bold number, NumberFlow.
+   Tap on the balance block toggles hide (TGUI `Spoiler`, see motion.md "Hide balance"). It also hides the
+   asset row amounts. Persisted in `ui.hideBalance`, applied before first paint.
+   While refetching with a cached value: Caption "Updating…" + `Spinner size="s"` above the number.
 ...
-4. Asset cards: one `rounded-2xl bg-tg-section` Cell per token. Coin Avatar 48, name, "250.5 USDT"
-   subtitle, USD value after. Tap pushes to asset detail with the shared coin icon.
-5. Optional "Finish setting up" Section (biometrics, backup).
+4. Asset cards: one `rounded-2xl bg-tg-section` Cell per token. Coin Avatar 48, name, subtitle
+   "250.5 USDT · $1.00" (amount · unit price), USD value after. Tap pushes to asset detail.
+5. Setup progress row (until all steps are done): a `Cell` with a % ring `before`, "Finish setup ·
+   2 steps left", `Navigation`. It opens the setup checklist page (see "Setup checklist"). Replaces the
+   lone biometrics toggle.
 ...
-Loading: skeletons in the same shapes. Zero balance: keep the layout, show "$0", and Receive is the obvious action.
+Loading: skeletons in the same shapes on the **first launch only**. Later launches show the cached
+balance + "Updating…". Zero balance: keep the layout, show "$0", and Receive is the obvious action.
```

### 2b. Asset detail: add one line
```diff
 round actions (Send, Receive, Exchange; Buy for TRX), history sheet with up to 30 rows.
+Under the actions: a `Cell` "On the TRON network" with a TRON icon and `Navigation` (opens a short
+explainer + Tronscan link). No price chart for USDT. TRX chart only if a spec asks for it.
```

### 2c. Send flow: replace item 1
```diff
-1. **Form:** amount is the hero: big input, token picker as a `SegmentedControl` or Cell,
-   "Max" plain button, USD hint under it. Recipient `Input` with paste and QR `IconButton`s.
-   A fee row shows the fee before confirm ("Fee about $1, paid in USDT"). The primary action is the
-   BottomButton "Continue". It is disabled until the form is valid, and says why in a hint.
+1. **Form, amount first** (order matters):
+   a. `SegmentedControl` USDT | TRX.
+   b. Amount hero: a 44–56 px input with the token in hint colour, "≈ $25.00" under it, "Max" plain button.
+   c. Inline validation under the amount, in `text-ds-danger`, with its fix as a link:
+      "Not enough USDT." [Receive USDT] / "Not enough TRX for the fee. You need 3.6 TRX." [Get TRX].
+   d. Recipient `Input header="To"` with paste and QR `IconButton`s; hint "TRON addresses start with T."
+   e. Fee `Section`: "Network fee · 3.6 TRX (about $1)". It is always a number (skeleton while
+      estimating, never "–" or "Enter an address").
+   f. BottomButton "Continue": disabled until valid, with the reason as a hint ("Enter an amount").
```

### 2d. Receive: replace the section
```diff
-## Receive
-Modal or page: Title "Receive USDT", hint "Send only USDT (TRC-20) or TRX on the TRON network",
-QR in a white rounded box (also in dark mode), the full address in a Cell with copy, and a primary
-"Share address" button. Copy gives `haptic.notify('success')` and a toast "Address copied".
+## Receive (page, not a sheet; reference `tg-wallet-flows.md` §2.6)
+Pushed with `navigateForward`. The skeleton is in the final shape while the address loads.
+1. `SegmentedControl` USDT | TRX (changes only the icon, title and warning; the address is the same).
+2. Hero: coin `Avatar size={96}` with a 32 px TRON badge at the bottom right. Title "Your USDT address".
+   Warning (Subheadline, centred): "Send only **USDT** on the **TRON network (TRC-20)**. Other tokens
+   or networks will be lost."
+3. Address card (`Section`): the full address in monospace, centred, wrapped on 2 lines. Row:
+   `Button mode="filled" size="l" stretched` "Copy address" + `IconButton mode="bezeled" size="l"` QR.
+   The QR button expands the same card (SPRING.layout) to show the QR in a white rounded box above the
+   address. There is no separate QR screen.
+4. Info `Section`: "Network · TRON (TRC-20)", "Arrives in · Usually under a minute" (only if measured),
+   "Minimum · …" (only if enforced).
+5. `Section header="Important to know"`: 2–3 bullet Cells (`multiline`), each one sentence.
+6. "Share address" is a secondary `Button mode="bezeled"` at the bottom (Telegram share). No BottomButton.
+Copy: `haptic.notify('success')` + the bottom toast "Address copied".
```

### 2e. Result: add specifics
```diff
 Success: large green check, "Sent", amount, recipient, "Done" BottomButton, "View in explorer"
-plain button. Call `celebrate()` once (haptic success + light confetti). Failure: red icon, a
+plain button. Details `Section`: To (short address), Amount, Network fee (TRX), Status.
+Call `celebrate()` once (haptic success + light confetti), and only for status `confirmed`. After the
+user's first success, show the Add to Home Screen card (see below) under the details. Failure: red icon, a
```

### 2f. New sections (append)
```markdown
## Setup checklist
Page from the home setup row. Header: a % ring (64 px) + Title "Finish setting up your wallet".
`Section header="Remaining steps"` of `Cell`s: done steps show a green check `before` and hint-colour
text with no chevron ("Wallet created", "Passcode set"); open steps show an empty circle, imperative text
and `Navigation` ("Back up seed phrase", "Turn on Face ID or fingerprint", "Receive your first USDT").
Order: backup first (largest risk). The home row disappears when all steps are done.

## First-run explainer (one time per feature: Payroll, Get TRX, Referral)
`Modal` with a 64 px icon, Title, 2–3 icon `Cell` rows (title + one-line subtitle, no chevrons),
`Button mode="filled" stretched` "Continue", and Caption "By continuing, you agree to the Terms." Shown
once (flag in CloudStorage). Never on the first app launch.

## Intro / info page (Referral, Payroll)
Hero (title with the concrete benefit + one line) → primary action (filled) + copy `IconButton` →
`Section header="How it works"` with numbered `Cell`s (`before` = 28 px number avatar) →
`Section header="Questions"` (3 Cells with `Navigation` opening a `Modal`) → Caption with the Terms link.

## Add to Home Screen prompt
Not on first launch. Shown after the first successful transaction (Result page) and as a dismissible
card at the top of Settings: `Section` with `Cell` (title "Open Gasless in one tap", subtitle "Add it
to your home screen.") + `ButtonCell` "Add to Home Screen" + `ButtonCell` "Hide". Hidden if
`checkHomeScreenStatus()` returns `added` or `unsupported`.
```

### 2g. Settings and Empty: tweaks
```diff
 ## Settings
 `List` of `Section`s with Cells and Navigation chevrons. Section header and footer text explain
 risky settings. Destructive actions sit in their own last Section in `text-tg-destructive`, and
 need a confirm `Modal`.
+Show the current value in `after` before the chevron ("On", "English", "USD"). Groups: General
+(Notifications, Passcode & biometrics, Language, Currency, Hide balance on launch), Security (backup,
+connected wallets), Support (Contact support, FAQ, News channel), Legal (Terms, Privacy), then the destructive
+Section. Notifications page footer: "You'll always get notifications about your transactions and security."
 ...
-- Empty: `Placeholder` with a small illustration or icon, one sentence, one action
-  ("No transactions yet. Receive USDT to get started." + "Receive").
+- Empty: `Placeholder` **inside the Section/sheet that will hold the data** (not full page), a 64 px
+  static icon (no mascots), title + one sentence, one action when there is a next step
+  ("No transactions yet" / "Your sends and deposits will show up here." + "Receive USDT").
```

---

## Patch 3: `motion.md`

```diff
 | `DURATION.instant` | 100 ms | Press feedback, toggles |
 | `DURATION.fast` | 180 ms | Small enter/exit, list items, fades |
-| `DURATION.base` | 320 ms | Page push/pop, sheets |
+| `DURATION.swap` | 160 ms | Page push/pop crossfade (default navigation) |
+| `DURATION.base` | 260 ms | Slide push (Home → Asset detail only) |
+| `DURATION.exit` | 170 ms, ease-in [0.4, 0, 1, 1] | Sheet/toast exit (exits ≈ 0.75× entrances) |
 | `SPRING.press` | stiffness 700, damping 30 | Press-scale release |
-| `SPRING.sheet` | stiffness 420, damping 40, mass 0.9 | Bottom sheets, modals |
-| `SPRING.layout` | stiffness 380, damping 36 | Layout moves inside a page |
-| `listStagger` | 30 ms per item, 50 ms delay, y 8 px to 0, fast | First render of lists (cap about 8 items) |
-| Skeleton shimmer | 1.4 s linear, translateX | Loading |
+| `SPRING.sheet` | stiffness 420, damping 40, mass 0.9 | Bottom sheets, modals (critically damped, ~330 ms; matches Telegram Wallet) |
+| Backdrop | 120 ms linear, starts with the sheet | Sheet/modal backdrop |
+| `SPRING.layout` | stiffness 500, damping 45 | Card expand (receive QR), the fee row appearing |
+| `listStagger` | 30 ms per item, y 8 px | **Result page details only.** Not on history, asset or settings lists |
+| Skeleton | static bars; 1.6 s opacity pulse 0.6↔1 starting after 600 ms | Loading (replaces the shimmer) |
+| Toast | in 180 ms (y 16→0, opacity), visible 2.5 s, out 170 ms | Copy and other confirmations, bottom pill |
+| Spoiler | hide 180 ms, reveal 200 ms, EASE_IOS | Hide balance |
```

```diff
 | Navigation | Transition |
 |---|---|
-| Push (row tap, action) | `navigateForward(path)`: View Transition. New page slides in from the right (100% to 0). The old page moves -30% and fades. 320 ms EASE_IOS. |
-| Pop (Telegram BackButton) | `navigateBack()`: the reverse. Wired in `MiniAppConfig.tsx`. |
-| Home row to asset detail | Same push. The coin icon is a shared element: `style={coinTransitionName(token)}` on both the 48 px Avatar and the 96 px img. |
-| Tab or segment switch | Crossfade 180 ms. No slide. |
+| Push (row tap, action) | `navigateForward(path)`: crossfade 160 ms (`DURATION.swap`), EASE_IOS. The new page arrives as a skeleton in its final shape. Telegram Wallet does exactly this. |
+| Pop (Telegram BackButton) | `navigateBack()`: the same crossfade. Wired in `MiniAppConfig.tsx`. |
+| Home row to asset detail | The only slide push: 260 ms, the new page from the right, the old page −20% without fade. The coin icon is a shared element (`coinTransitionName(token)`). |
+| Tab or segment switch | Instant (0 ms). Content swaps; images may fade in 120 ms as they load. |
+| Skeleton → content | Hard swap, no fade (images: 120 ms opacity). |
 | Sheet / Modal | Slide up with SPRING.sheet. The backdrop fades 180 ms. |
+| Receive QR toggle | The card grows with SPRING.layout, then the QR fades/scales 0.96→1 over 120 ms. Container first, content second. |
+| Hide / show balance | TGUI `Spoiler`: the text crossfades with the particles (180/200 ms). No layout shift. Reduced motion: static dots, instant. |
```

Fix the existing `Sheet / Modal` row: "The backdrop fades 120 ms, starting with the sheet."

Add after the table:
```markdown
### Sequencing
1. Never move two large surfaces at once. Dismiss the keyboard or keypad (≈150 ms) before a sheet enters.
2. Container first, then content (card grows, then inner content fades).
3. Exits are faster than entrances (≈0.75×) and use ease-in.
4. Validation errors: colour swap + `haptic.notify('error')`. No shake (Wallet does not shake; shakes read as blame).
```

`src/shared/lib/motion.ts` follow-up: add `DURATION.swap = 0.16`, `DURATION.exit = 0.17`; set `DURATION.base = 0.26`; set `SPRING.layout = { stiffness: 500, damping: 45 }`; update the View Transition CSS in `globals.css` (keyframes: opacity only for the default; slide only under `[data-vt="asset"]`).

---

## Patch 4: `components.md`

```diff
 | Seed words hidden | `Spoiler` | Words must not be in the DOM before reveal |
+| Balance hidden | `Spoiler` around `BalanceHeadline` / `Amount` | Keep the text box size; `aria-label` "Balance hidden" |
+| Inline field error with fix | `Text` in `text-ds-danger` + `Link`/`Button mode="plain" size="s"` | "Not enough TRX for the fee." + "Get TRX" |
+| Info rows (key · value) | `Section` + `Cell` with `after` (no `Navigation` unless it opens something) | Network, Arrives in, Fee, Rate |
+| Risk list | `Section header="Important to know"` + `Cell multiline` with a bullet `before` | 2–3 items, one sentence each |
+| Setup progress | `Cell before={<ProgressRing value={0.75}/>}` + `Navigation` | Custom 32 px SVG ring wrapper (gap in TGUI) |
+| Copy + QR pair | `Button mode="filled" stretched` + `IconButton mode="bezeled" size="l"` | Receive address card |
```

```diff
-`RoundAction`, `Skeleton` (shimmer), `Amount` / `BalanceHeadline` / `FlowAmount`, `InlineStatus` /
+`RoundAction`, `Skeleton` (static + delayed pulse), `Amount` / `BalanceHeadline` / `FlowAmount` (all take `hidden`), `InlineStatus` /
 `EmptyState`, `ErrorState` (error id + support), `AddressAvatar`, `HistorySheet`, `HistoryRow`,
-receive QR box, `haptic` (`src/shared/lib/telegram-haptics.ts`), `celebrate()`, `navigateForward` / `navigateBack`.
+receive QR box (expandable address card), `ProgressRing`, `TokenNetworkBadge` (coin + TRON badge),
+`haptic` (`src/shared/lib/telegram-haptics.ts`), `celebrate()`, `navigateForward` / `navigateBack`.
```

Add to the map: `| Toast | react-hot-toast on ds tokens, position **bottom-center**, pill, icon left, 2.5 s |` (replaces the current Toast row; `toaster.tsx` is `top-center` today).

---

## Patch 5: `checklist.md`

```diff
 ## Do
+- Show the fee (in TRX) and every blocking error **before** the confirm step, each error with its fix link.
+- Name the token and the network in bold in every receive warning.
+- Put empty states inside the card that will hold the data.
+- Use the cached value + "Updating…" instead of a skeleton after the first launch.
 ## Don't
+- Add list stagger, shimmer sweeps, shakes or bounces (one `SPRING.pop` on the result check is the only bounce).
+- Show "-", "Enter an address" or an empty pill in a fee row.
+- Fire confetti for a pending (submitted) transaction.
+- Ask for Add to Home Screen on first launch.
 ## Review checklist
+14. [ ] Amounts hide with the balance toggle (home, asset rows, asset detail) and never on forms or confirm.
+15. [ ] Every money screen shows the network ("TRON (TRC-20)") somewhere the user can check it.
```

---

## Patch 6: `SKILL.md` (references and principles)

```diff
 References (open them before building a screen):
 - `docs/design/references/tg-wallet-home-light.png`: Home, light
 - `docs/design/references/tg-wallet-home-dark.png`: Home, dark
 - `docs/design/references/tg-wallet-asset-light.png`: asset detail
+- `docs/design/references/tgw-2026/`: Telegram Wallet 2026 patterns (receive page, amount-first send, exchange,
+  setup checklist, hide balance, settings, empty/skeleton). Copy from `out/frames/ref-*.png` of the review
+  (status bar cropped, personal data blurred). Patterns only: no brand, mascots or illustrations.
 ...
-6. **Short, plain copy.** Product promise: your own address, fee about $1, no TRX needed. See `copy.md`.
+6. **Short, plain copy.** Product promise: your own address, fee about $1 paid in TRX, shown before you confirm. See `copy.md`.
+8. **Prevent the expensive mistake.** Wrong network, wrong address, no TRX for the fee: warn where the
+   choice is made, in bold, with the fix one tap away.
```

Suggested reference files to copy (from `/private/tmp/claude-501/s/527726672971/scratchpad/tgw/out/frames/`):
`ref-04-home`, `ref-03-home-updating-skeleton`, `ref-16-receive-address`, `ref-18-receive-qr`, `ref-17-copied-toast`, `ref-10-transfer-insufficient`, `ref-25-exchange-insufficient`, `ref-29-setup-checklist`, `ref-36-hide-balance`, `ref-38-settings`, `ref-42-notifications`, `ref-35-history-empty`, `ref-34-history-skeleton`, `ref-26-referral`, `ref-27-referral-faq`.
