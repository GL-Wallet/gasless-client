# 012: Onboarding UI redesign
Status: in progress (branch `ui/onboarding`, not merged)
Backlog: UI redesign (onboarding slice)
Repos: gaslesswallet (TMA)

## Problem
The old onboarding looked like a generic web form inside Telegram. The seed
screen was weak (owner screenshot `docs/design/owner-feedback/seed-weak.png` in
the main checkout): the words were shown at once, the tips were a wall of text,
and the CTA had no proper disabled state. The owner wants a Telegram-native
wallet in the style of Walt: TGUI components, native bottom buttons and Fluent
stickers. The old UI is not a reference.

## Change
Only the UI changes. The hooks in `features/wallet-setup/model` and `kernel/auth`,
the PIN length (6) and the encryption are unchanged.

Visual rules (owner decisions, latest wins):
- Telegram-native, Walt-like. No custom brand palette or font.
- TGUI first (`docs/design/TGUI-FIRST.md`): Placeholder, Title, Section/Cell,
  Spoiler, Chip, Modal, native MainButton/SecondaryButton.
- Every illustration is a Fluent emoji sticker (120 pt, welcome 160 pt) in the
  Placeholder header, with no card or backdrop. Static Fluent 3D PNGs (MIT,
  `src/shared/ui/illustration/stickers/LICENSE`) stand in until the animated
  `Sticker` from proto/visual lands.

Per screen (job → design):

| Screen | Job | Design |
|---|---|---|
| Welcome | "Is this for me and is it safe?" | Full-bleed Telegram-blue gradient, 💸 160 pt sticker, "Send USDT on TRON in Telegram" / "Fee about $1, no hidden costs. Only you hold the keys.", white "Get started", terms line. **Copy needs owner approval.** |
| Choose | "Create or bring my wallet" | StepHero (💰), MainButton "Create new wallet", TGUI Section with Import (12-word phrase) and Connect (Soon, `aria-disabled`). |
| Passcode intro | "Why a passcode?" | Centred StepHero (🔒), footnote about recovery, MainButton "Set passcode". |
| Passcode set/confirm | "Type 6 digits, fast" | StepHero (🙈), PinDots, shared `Keypad variant="pin"` (72 pt round keys with letters, PinInput look). Mismatch: shake, red lead, back to step 1. Overflow digits buffered for fast typists. |
| Biometry | "Skip the code next time" | Centred StepHero (🛡️), copy says Face ID or fingerprint from `useBiometry().type`. MainButton + SecondaryButton "Maybe later" (bottom). |
| Seed backup | "Write the words safely" | StepHero (📝), 12 masked cells under TGUI Spoiler with "Tap to reveal" pill; words not in the DOM until revealed; hide on app switch; copy/cut/context menu blocked ("Copying is off for safety"). One hint line "Paper only. Never share it. Why?" opens a sheet with the three tips (✍️ 🚫 🔒). "I wrote it down" enabled 3 s after reveal. SecondaryButton "Back up later" opens a warning sheet. |
| Seed check | "Prove I wrote it" | StepHero (🔍), 3 numbered slots, 12 TGUI Chips, shake + red tint on a wrong pick. Done: ✅ sticker, "Phrase backed up". |
| Import | "Get my wallet in without a typo" | StepHero (🔑), textarea card with word count, Paste, Scan QR; prefix suggestions while typing, edit-distance suggestions for an unknown word (tap replaces it); checksum checked before submit; "Phrase looks valid." |
| Add to home | "Open in one tap" | Settings banner (`AddToHomeCard`) and sheet (`AddToHomePrompt`, TGUI Placeholder). Uses Bot API 8.0 home screen calls. |

### Shared files (additive edits only)
- `src/app/_styles/tokens.css`: `--ds-hero`, `--ds-hero-top`.
- `tailwind.config.js`: `ds.hero`, `ds.hero-top`.
- `src/shared/lib/telegram/home-screen.ts`: `getHomeScreenStatus`, `requestAddToHomeScreen`, `onHomeScreenAdded`.
- `src/shared/lib/telegram/theme.ts`: `setChromeColor`, `getAccentColor`.
- `src/shared/lib/telegram/index.ts`: new exports.
- `src/shared/lib/telegram/links.ts` (new): `openExternalLink`.
- `src/shared/lib/telegram/bottom-buttons.ts`: optional `position` for the SecondaryButton.
- `src/shared/hooks/useBiometry.ts`: returns `type`.
- `src/shared/ui/modal-header.tsx`: Android title width fix, `ModalScrim`.
- `src/dev/telegram-env.ts` (dev only): SecondaryButton position, Android
  'finger' biometry, inactive button style, QA knobs.
- `src/pages/(app)/(settings)/AppSettingsPage.tsx`: shows `AddToHomeCard`.
- New shared UI: `src/shared/ui/keypad/`, `src/shared/ui/illustration/`.

### i18n
`public/locales` is not edited. New keys with en/ru/uk:
`docs/specs/i18n/ui-onboarding.json`. Merge them into the locale files.

## Out of scope
- Kernel unlock screens (enter passcode after launch) are not restyled.
- Connect wallet flow (spec 007, own-wallet branch).

## Merge notes
- Replace `CONNECT_WALLET_PATH` in `WalletSetupPage.tsx` with `ROUTES.CONNECT_WALLET`.
- Swap the body of `Illustration.tsx` for `<Sticker>` from proto/visual; keep the slot names.
- The wallet-created result page should call `useAddToHomePrompt`.
- Set `VITE_TERMS_URL` and `VITE_PRIVACY_URL`.
- PinInput from TGUI is not used: its `value` is initial-only (clearing after a
  mismatch needs a remount), it puts the digits in input DOM, and the brief
  requires the shared Keypad. The Keypad matches PinInput's look instead.
- Welcome copy needs owner approval.

## Risks and rollout
No money-flow change. Logic hooks are untouched. Risk is visual only. The
seed safety rules (no clipboard, no words before reveal) are kept.

## Verification
- `npx tsc -b`, `npx eslint` (0 errors), `npm run build`.
- Screenshots: 17 states × light/dark × iOS/Android × 390/360 per round,
  Playwright on port 5310 with the dev Telegram mock.
- UI-SCORE gate (`docs/design/UI-SCORE.md`): two Opus judges per round, lower
  total counts, 5 rounds max. Scores in `docs/design/scores/onboarding-r{1..5}-judge{A,B}.json`.
- Two Opus code reviews (UX/visual; seed/PIN correctness, safety, a11y).

### UX scores (min of both judges, lowest variant)
Lowest variant per screen (light/dark × iOS/Android × 390/360; variants differ by at most 3 points). Gate is 90; it was not reached on 6 of 8 screens after the 5-round limit.

| Screen | Round 1 | Round 5 |
|---|---|---|
| welcome | 87 | 87 |
| create | 75 | 86 |
| passcode-intro | 77 | 90 |
| passcode-set | 72 | 89 |
| face-id | 76 | 87 |
| seed | 73 | 80 |
| import | 62 | 84 |
| add-to-home | 71 | 85 |

After round 5 (not judged again): seed, word check and import fit at 360 × 740
(72 pt art on short screens), the word check result is a centred success state
without the words, and the reviewer fixes below are in.

Open judge asks, not done: a Face ID / fingerprint sticker (Fluent has none;
waiting for proto/visual), TGUI Textarea for import, address preview before
import, darker-at-top welcome gradient (conflicts with the owner's layout).

### Code review fixes
- Passcode re-set with biometry on: a failed token update turns biometry off.
- Biometry step waits for `useBiometry` to mount instead of being skipped.
- `bioBusy` reset in `finally`; keypad locked once the second entry matches.
- SecondaryButton `position` always sent (defaults to `left`), so it does not stick.
- Import: no double submit while loading; scanned QR text normalised.
- Word check: `handleConfirmed` runs once.

Known, not changed: `ModalHeader` now shows a left-aligned title on Android app-wide;
welcome text colour assumes a dark enough Telegram button colour; the terms line
shows without links when `VITE_TERMS_URL` is unset.

### TGUI imports
| Scope | Before | After |
|---|---|---|
| Whole `src` | 20 statements, 16 distinct | 29 statements, 19 distinct |
| Onboarding screens | 0 | 9 statements, 11 distinct (Button, Cell, Navigation, Section, Modal, Subheadline, IconButton, Chip, Spoiler, Placeholder, Title) |
