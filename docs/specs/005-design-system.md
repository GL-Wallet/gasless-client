# 005: Design system: Telegram UI (TGUI), Telegram Wallet look
Status: in progress. Foundation built on `feat/tgui` (TGUI, tokens, motion, components, tab bar, hubs); screens continue in spec 010 and the ui/* branches.
Backlog: UX-REVIEW app-wide items (button hierarchy, "-" before data, low-contrast errors, not Telegram-native, theme toggle)
Repos: gaslesswallet
Skill: `.claude/skills/gasless-ui/` (load before building or changing any screen)

## Problem
UX review score 4/10. Every button is an outlined box, so there is no primary action.
The app ships its own black/white palette and a theme toggle that ignores the user's
Telegram theme. Values render as "-" or a bare "USDT" before data arrives. The error
red is about 2.3:1 on black. There is no type, radius or elevation scale.

## Decision
`@telegram-apps/telegram-ui` (TGUI) with the Telegram Wallet layout
(`docs/design/references/tg-wallet-*.png`). Tailwind stays for layout and for
screens until they are migrated. shadcn/Radix parts stay only where TGUI has no
equivalent (see Gaps).

The first commit on this branch (dca7f89) built option (a) instead: shadcn plus Telegram tokens.
Its token layer (`tokens.css`, `telegram-theme.ts`) is kept. It gives unmigrated Tailwind
screens the Telegram theme during the migration.

### Options compared (checked 2026-12-04)
| | TGUI 2.1.13 | shadcn + Telegram tokens | Konsta UI 5.6 |
|---|---|---|---|
| Native look | iOS and Android ("base") skins, matches Telegram | Single look, built by hand | iOS 26 / Material, not Telegram |
| Theme | Reads `--tg-theme-*` vars | Same vars (built) | Manual mapping |
| Size (min+gz) | 29.8 KB JS for 20 components + 10.8 KB CSS | 0 new | about 1.3 MB unpacked |
| Maintenance | 875 stars. Last commit 2025-10-14, last npm 2025-12-05, 46 open issues. Old `@telegram-apps` scope. | We own it | Active, monthly releases |
| React | peer `^18.2` (blocks React 19) | any | v5 targets React 19 |
| Tailwind | Separate CSS, works beside Tailwind 3 (see Gotchas) | Tailwind 3 | v5 needs Tailwind 4 |
TGUI won on native look and owner preference. Its maintenance risk is accepted:
pin 2.1.13, keep wrappers thin, and be ready to fork it if a React 19 move needs it.

## Architecture
- Theme: `src/shared/lib/telegram-theme.ts` is the only SDK touch point. It binds
  `--tg-theme-*` (SDK v1 `bindThemeParamsCSSVars`; SDK 3 `themeParams.bindCssVars()`),
  sets the `dark` class and returns the scheme. It also gives `getTelegramPlatform()`
  (ios for iOS/macOS, base otherwise).
- `AppRoot` (`src/app/_providers/index.tsx`) receives `appearance` and `platform`
  explicitly. TGUI's own detection reads `window.Telegram.WebApp`, which we do not load.
- CSS order (`globals.css`): TGUI `styles.css` comes first, then `tokens.css`, then the Tailwind
  layers. This way Tailwind utilities passed as `className` win over TGUI rules.
- Colours in Tailwind: `tg-*` (TGUI vars: `text-tg-hint`, `bg-tg-section`, ...) and
  `ds-*` (status colours with AA contrast, fills). Never `text-[var(--tgui--x_y)]` (see Gotchas).
- Motion: `src/shared/lib/motion.ts` (spec, `navigateForward`/`navigateBack` with View
  Transitions), `telegram-haptics.ts`, `celebrate.ts`. The skill's `motion.md` has the numbers.

## Component mapping (src/shared/ui → TGUI)
| Ours | TGUI | Notes |
|---|---|---|
| `button.tsx` (primary/secondary/ghost/destructive) | `Button` mode `filled` / `bezeled` / `plain` / `gray`, `size l`, `stretched`, `loading` | Destructive has no mode: use `filled` with a `bg-ds-danger-solid` class. The main CTA becomes the Telegram BottomButton (SDK branch). |
| `round-action.tsx` (new) | none | Wallet round action: 44 px accent circle + caption. Keep ours (motion + haptics). |
| `section.tsx` Section/Cell | `Section`, `Cell`, `ButtonCell`, `Navigation` (chevron), `List` | `Cell` props: `before`, `after`, `subtitle`, `description`, `multiline`, `Component` for links. |
| `link-item.tsx`, `switch-item.tsx`, `action-item.tsx` | `Cell` + `Navigation` / `Switch` | Delete after migration. |
| `input.tsx`, `textarea.tsx`, `label.tsx`, `form.tsx` | `Input` (`header`, `status`, `after`), `Textarea` | Keep react-hook-form `Form*` wrappers. Error text uses `ds-danger`. |
| `input-otp.tsx`, passcode keypad | `PinInput` | PinInput has its own keypad. Check it against our passcode flow before swapping. |
| `select.tsx`, token picker | `Select` (native) or `Modal` with `Cell` list | Native select is fine for the token picker. |
| `tabs.tsx` (Single/Multiple) | `SegmentedControl` | |
| `drawer.tsx` (vaul), `dialog.tsx` | `Modal` (+ `Modal.Header`) | Modal portals into AppRoot, so it keeps TGUI vars. vaul does not (Gotcha 2). |
| `alert-dialog.tsx`, `alert/Alert` | `Modal` with two `Button`s | Keep the promise-based `useAlert` API and swap only the view. |
| `skeleton.tsx` | ours (shimmer) | TGUI Skeleton is an opacity pulse that ignores reduced motion. |
| `amount.tsx`, `formatted-number.tsx` | none | Keep: `Amount` plus NumberFlow `BalanceHeadline`/`FlowAmount` in the wallet-home widget. |
| `status.tsx` InlineStatus / EmptyState, `error-state.tsx` | `Placeholder` (empty, error), `Banner` (inline notice), `Info` | Keep `ErrorState` logic (error id, copy) and render it inside `Placeholder`. |
| `toaster.tsx` (react-hot-toast) | `Snackbar` | Snackbar is one-at-a-time and needs a small queue hook. Until then keep react-hot-toast on ds tokens. |
| `avatar.tsx` | `Avatar` (sizes 20/24/28/40/48/96 only), `AvatarStack` | Address avatar: `AddressAvatar` in the widget. |
| `badge.tsx` | `Badge` | |
| `checkbox.tsx`, `switch.tsx` | `Checkbox`, `Switch` | |
| `progress.tsx`, `page-loader`, `spinner-loader`, `pyramid-loader` | `Progress`, `Spinner`, `CircularProgress` | Drop the pyramid loader. |
| `pagination.tsx` | `CompactPagination` or infinite list | |
| `mask.tsx` (seed reveal) | `Spoiler` | Spoiler must not render the words until revealed (UX review S-finding). Check that before use. |
| `page-header.tsx`, `responsive-page-header.tsx` | `Title` / `LargeTitle` | Telegram draws the native header, so keep only an in-page title. |
| `copy-to-clipboard.tsx`, `qr-scanner-button.tsx` | `IconButton` mode `plain` | Keep the logic and swap the button. |
| `card.tsx`, `surface`, `shiny-borders`, `magicui/*` | `Card` or `Section` | Delete the magicui effects (shiny text, box reveal): they are not native. |
| `dropdown-menu.tsx` | `Modal` with Cells | |
| `theme-provider.tsx`, `mode-toggle` (deleted) | `AppRoot appearance` | |

## Gaps (keep ours)
Amount/NumberFlow money display, round actions, shimmer skeleton, InlineStatus with AA
status colours, ErrorState (error id + support), react-hook-form wrappers, address avatar,
QR view, receive address box, haptics, page transitions, toast queue (until Snackbar is wrapped).

## Migration order and effort (from sprint1/trust)
Shared first: S. Port this branch's `telegram-theme.ts`, providers (AppRoot),
`globals.css` order, `tailwind.config.js` (`tg-*`, `ds-*`, type ramp, twMerge config),
`motion.ts`, haptics, `round-action`, `skeleton`, and the `wallet-home` widget.
| # | Screen | Effort | Note |
|---|---|---|---|
| 1 | Home | S | Widget exists. Re-apply sprint1 changes (empty state, Get TRX rule). |
| 2 | Asset detail / history (`/transactions/:token`) | S | Widget exists. Row tap should open the tx detail Modal. |
| 3 | Receive | S | Modal + QR + address Cell + copy. Sprint1 made it a page. |
| 4 | Send (form) | M | Input, SegmentedControl, Section rows for fee/total, BottomButton (SDK branch). |
| 5 | Send confirm + in progress + result | M | Modal, Placeholder with status icon, celebrate(). |
| 6 | Exchange (Get TRX) | M | Same parts as Send. |
| 7 | Settings, backup, wallet manager | S | Pure List/Cell/Switch. The best fit for TGUI. |
| 8 | Onboarding, wallet setup | S | Sprint1 rewrote these. Placeholder + Button. |
| 9 | Passcode | M | PinInput vs our keypad. Check biometrics flow. |
| 10 | Seed phrase + confirm | M | Spoiler, Chip grid. Security review required. |
| 11 | Referral | S | Section/Cell, Banner for the reward. |
| 12 | Batch (5 pages) | L | Largest surface. Do it last. |
| 13 | Cleanup | S | Remove magicui, shadcn leftovers, `framer-motion` users, unused deps. |
Total: about 2–3 weeks for one developer. Steps 1–3 and 7 can ship first.

## Gotchas found in the proof of concept
1. TGUI detects appearance and platform from `window.Telegram.WebApp`, which this app does not load. Pass both to `AppRoot`.
2. `--tgui--*` vars live on the AppRoot element, not on `:root`. Anything portaled to `body`
   (vaul Drawer, Radix Dialog/Select/Dropdown, react-hot-toast) has no TGUI colours, so use
   TGUI `Modal` or `ds-*` tokens there.
3. Tailwind turns `_` into a space in arbitrary values, so `text-[var(--tgui--hint_color)]` becomes
   `var(--tgui--hint color)` and silently does nothing. Use the `tg-*` colours. Also add a `color:`
   type hint for any `text-[var(...)]`.
4. TGUI CSS has no `@layer`. It must be imported before `@tailwind` so `className` utilities win.
   Preflight element resets lose to TGUI classes by specificity, which is fine.
5. tailwind-merge drops `text-ds-*` next to custom font sizes (`text-headline`) unless the size
   groups are registered (`src/shared/lib/utils.ts`).
6. `AppRoot` is a plain div: give it `flex flex-1 flex-col` or pages lose full height.
7. `Section` adds dividers with `Children.map`, so a Fragment counts as one child. Pass arrays.
8. TGUI typography sets its own colours (Subheadline = text colour). Section.Header is uppercase on
   iOS. Override with `[&_*]:!normal-case`.
9. TGUI Skeleton is an opacity pulse over `bg_color` and ignores reduced motion. Use ours.
10. `Avatar` sizes are limited to 20/24/28/40/48/96.
11. `react-simple-pull-to-refresh` clips overflow. Full-bleed sheets need the container to bleed (`-mx-4`).
12. vaul `DrawerTrigger asChild` needs a ref-forwarding child (RoundAction forwards).
13. **Build:** `rollup-obfuscator` (vite.config.ts) breaks dynamic `import()`. Production keeps a
    bare `import("canvas-confetti")` that fails at runtime. With the obfuscator off, Rollup emits
    the chunk correctly. Lazy loading and route code-splitting are blocked until the obfuscator's
    `include`/`exclude` is fixed. This is why confetti is imported statically.
14. `manualChunks` puts every node_modules module into `vendor`, so lazy-loaded libraries must be excluded there too.
15. `motion` 14 (`motion/react`) is 50 KB gz, against 38 KB for framer-motion 11. Use `LazyMotion` + `m`
    with `domAnimation` in the migration to cut it.
16. TGUI peer is React `^18.2`. A React 19 upgrade needs a TGUI fork or update.
17. View Transitions: Chromium 111+ (Android WebView, desktop) and Safari 18+ (iOS 18). Older
    clients get instant navigation. The Telegram BackButton goes through `navigateBack`.

## Bundle
Added (min+gz, React external): TGUI 29.8 KB JS + 10.8 KB CSS, motion +12 KB over
framer-motion, @number-flow/react 6.2 KB, canvas-confetti 4.3 KB: about 63 KB total.
The vendor chunk is about 600 KB gz, mostly tronweb, so splitting tronweb matters more (blocked by gotcha 13).

## Contrast decisions
Received amounts use `ds-success` (#116329 light, 7.4:1 on white; #3fb950 dark) instead of
Telegram Wallet's bright green (about 2.2:1). Accent button text keeps the user's Telegram
pair (white on #2ea6ff is 2.6:1, the same as Telegram's own MainButton).

## Verification
tsc, eslint (0 errors) and build pass. Before/after screenshots at iPhone 13 size in light
and dark, plus a Playwright video of the push/pop transitions:
`/private/tmp/claude-501/s/527726672971/scratchpad/proto-design/`.
