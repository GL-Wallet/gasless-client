---
name: gasless-ui
description: Gasless Mini App UI rules (TRON USDT wallet in Telegram, Telegram Wallet look). Load before you build, change or review any screen, component, copy string, colour, animation, haptic or BottomButton in this repo. Covers TGUI components and our wrappers, screen templates, tokens, motion, flows (confirm, PIN, amount, address), i18n, a11y, performance and the review checklist.
---

# Gasless UI

The app must look and feel like Telegram Wallet: users should read it as part of Telegram,
not as a website. Decision and background: `openspec/specs/design-system/spec.md`.

References (open them before building a screen):
- `docs/design/references/tg-wallet-home-light.png`, `tg-wallet-home-dark.png`: Home
- `docs/design/references/tg-wallet-asset-light.png`: asset detail
- `docs/design/references/walt/`: Telegram Wallet (Walt) 2026 patterns: onboarding screens,
  `frames/ref-*.png`, flows, motion timings, copy. Patterns only: no Walt brand, mascots or art.
- Layout and IA: `openspec/specs/wallet-ui/spec.md` (job → design per screen, tab bar,
  feature IA). Design from the user's job, not from the existing screen.

Live code to copy from:
- `src/widgets/wallet-home/` Home and asset detail (balance, round actions, asset cards,
  history sheet with paging, transaction detail Modal)
- `src/pages/(wallet)/(transaction)/TransactionResultPage.tsx` result states and on-chain polling
- `src/pages/(wallet)/receive/ReceivePage.tsx` Receive
- `src/pages/(app)/(settings)/AppSettingsPage.tsx` + `src/features/app-settings/ui/` Settings list
- `src/widgets/home/` Home cards (TRX notice, setup progress)
- `src/widgets/tab-bar/` bottom tab bar; `src/pages/(app)/(activity)/` Activity tab

## Principles
1. **One primary action per screen.** It is the Telegram BottomButton (`useMainButton`) on flow
   screens, or one filled TGUI `Button`. Everything else is `bezeled`, `plain`, `gray` or a Cell.
2. **Wallet hierarchy, top to bottom:** hero balance, action tiles, notices, Quick send, asset grid,
   history sheet.
3. **Telegram owns the colours.** Use only `tg-*` and `ds-*` Tailwind colours. No hex in
   components (exceptions are listed in `tokens.md`). No theme toggle.
4. **Native parts first.** TGUI component, then our wrapper, then custom code (`components.md`).
5. **Show the state, never a placeholder string.** Skeleton while loading, Placeholder or
   ErrorState for empty and error. Never "-", "NaN" or a bare "USDT".
6. **Honest copy.** Your own address; the network fee is paid in **TRX** (about $1). Never write
   "no TRX needed", "paid in USDT", "free" or "instant" about transfers (`copy.md`).
7. **Celebrate only what is on chain.** "Submitted" is neutral ("Sending…"). Confetti and the
   success haptic fire once, after the transaction is confirmed (`templates.md`, Result).
8. **Motion explains navigation, and stays out of the way.** 160 ms crossfades, instant tabs,
   no stagger on money lists; transform and opacity only; reduced motion respected (`motion.md`).
9. **Prevent the expensive mistake.** Wrong network, wrong address, no TRX for the fee: warn where
   the choice is made, in bold, with the fix one tap away.

## Files in this skill
| File | Use it for |
|---|---|
| `components.md` | TGUI components, our wrappers, props that matter, gotchas |
| `templates.md` | Screen templates: home, asset, send, confirm, result (submitted/confirmed/failed/unknown), receive, history, settings, empty/error/loading |
| `flows.md` | Confirm step, PIN and biometry, amount input, address and QR, validation timing |
| `tokens.md` | Theme params, Tailwind colours, type ramp, spacing, safe areas, contrast exceptions |
| `motion.md` | Durations, springs, transitions, haptics, BottomButton rules |
| `copy.md` | Copy rules, fee wording, approved strings |
| `quality.md` | i18n (en/ru/uk), accessibility, safe areas and fullscreen, performance budget, skeleton/empty rules |
| `checklist.md` | Do / don't and the review checklist (run it before you call a screen done) |

## Setup facts (do not re-discover)
- **All Telegram calls go through `src/shared/lib/telegram/`** (SDK `@tma.js/sdk-react` 3.x).
  Nothing else imports the SDK. Haptics: `hapticImpact`, `hapticNotify`, `hapticSelection`.
  BottomButton: `useMainButton`, `useSecondaryButton`. Theme: `useTelegramColorScheme`,
  `setChromeColors`, `setBottomButtonColors`, `getTguiPlatform`.
- `initTelegram()` (`src/shared/lib/telegram/init.ts`) binds `--tg-theme-*` and
  `--tg-viewport-*` CSS vars before React renders.
- `src/app/_providers/index.tsx`: `ThemeProvider` (Telegram scheme, OS outside Telegram) >
  `MotionConfig reducedMotion="user"` > `LazyMotion features={domAnimation}` > TGUI `AppRoot`
  (gets `appearance` and `platform` explicitly) > query, auth, alerts.
- `MiniAppConfig.tsx` paints the header, background and bottom bar with `secondary_bg_color`,
  sets the native button colours, and drives the Telegram BackButton (`navigateBack`).
- CSS order in `src/app/_styles/globals.css`: TGUI styles, `tokens.css`, Tailwind. Do not reorder.
- Tailwind classes in `className` override TGUI. TGUI typography sets colour and weight:
  override with `!` (`!text-ds-success`).
- Dev: `npm run dev:browser` (mock Telegram with a fake bottom bar), `npm run dev:tg:local`
  (real Telegram Desktop on this computer). See `docs/guides/dev-local.md`.

## Verify
`npx tsc -b`, `npx eslint src` (0 errors), `npm run build` (production, obfuscator on).
If you add a dynamic `import()`, check the built `dist/assets/index-*.js` resolves it to a chunk
(`components.md` gotcha 10). Screenshot light and dark at 390x844 and 360 px wide and compare with
the references.
