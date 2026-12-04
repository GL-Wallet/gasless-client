# 005: Design system on Telegram theme tokens
Status: prototype (branch `proto/design-system`)
Backlog: UX-REVIEW app-wide items (button hierarchy, "-" before data, low-contrast errors, not Telegram-native, theme toggle)
Repos: gaslesswallet

## Problem
UX review score 4/10. Every button is an outlined box, so there is no primary action.
The app ships its own black/white palette and a light/dark toggle that ignores the
user's Telegram theme. Values render as "-" or a bare "USDT" before data arrives.
Error red is `hsl(0 63% 31%)` on black (about 2.3:1). There is no type, radius or
elevation scale: each screen picks its own `text-lg`, `rounded-md`, border colour.

## Options (checked 2026-12-04)

| Criterion | (a) shadcn/Radix + Telegram tokens | (b) TGUI `@telegram-apps/telegram-ui` | (c) Konsta UI `konsta` |
|---|---|---|---|
| Telegram-native look | Good if we copy TGUI/iOS metrics (cells, sections, 17pt body). One look on all platforms. | Best: separate iOS and Material skins, matches Telegram's own UI. | Good iOS 26 / Material 2025 skins, but generic mobile, not Telegram. |
| Light + dark from themeParams | Yes: plain `--tg-theme-*` CSS vars with fallbacks. | Yes, built in (`AppRoot` reads theme). | Manual: map theme vars into Konsta colours. |
| Bundle | 0 new deps. Radix parts already shipped. | 2.6 MB unpacked, own CSS (~100 KB) plus `@floating-ui`, a vaul fork, `@twa-dev/types`. | 1.3 MB unpacked, tree-shaken Tailwind classes, small. |
| Maintenance | shadcn pattern: we own the code. Radix active (react-slot 1.5.0, Oct 2026). | Semi-maintained: 875 stars, last commit 2025-10-14 (version bump), last npm 2.1.13 on 2025-12-05, 46 open issues. Under the old `@telegram-apps` scope, which tma.js has left for `@tma.js/*`. | Active: 4.3k stars, v5.6.0 on 2026-11-27, monthly releases. |
| React 18 | Yes. | Yes (peer `^18.2`). | v5 targets the React 19 API. v3 supports React 18 but is frozen. |
| Tailwind | Stays on 3.4. | Own CSS beside Tailwind: two styling systems, specificity clashes. | v5 needs Tailwind v4 (`@theme` config). Means a Tailwind 3 to 4 migration first. |
| Migration cost | S–M, incremental: tokens re-skin every screen at once, then component swaps screen by screen. | L: rewrite every screen to TGUI components, keep Tailwind for layout. | L: Tailwind 4 + React 19, then rewrite screens. |
| Fintech trust feel | We control it: tabular amounts, AA semantic colours, restrained accent. | Neutral, native. No amount/fee/status components. | Neutral. No fintech parts. |

Not chosen, noted: Telegram Wallet itself uses a native-looking custom kit, not TGUI.
Tonkeeper web uses its own styled-components kit. Neither is reusable.

## Recommendation: (a)
Keep shadcn/Radix/Tailwind and rebuild the token layer on Telegram theme variables,
borrowing TGUI's metrics (16 px insets, 12 px section radius, 44–56 px cells,
iOS type ramp). Reasons:
1. Zero new runtime deps and no second styling system. TGUI's own CSS would fight
   Tailwind on every screen, and it has had no real commit in 14 months.
2. Konsta's current major needs Tailwind 4 and React 19: two migrations before any UX gain.
3. Tokens fix most of the review in one change (primary colour, contrast, dark/light
   from Telegram). Components then move screen by screen without a freeze.
4. The fintech pieces that matter (Amount, fee row, status, skeleton values) do not
   exist in any kit. We would build them either way.
Revisit (b) only if a native per-platform look becomes a hard requirement. A TGUI
pilot on Settings could then reuse these same CSS variables.

## Token layer (independent of the SDK version)
- Input: only plain CSS variables, the names that tma.js `themeParams.bindCssVars()`
  and `viewport.bindCssVars()` produce: `--tg-theme-{bg,secondary-bg,section-bg,text,hint,subtitle-text,link,accent-text,button,button-text,destructive-text,section-header-text,section-separator,header-bg,bottom-bar-bg}-color` and
  `--tg-viewport-{safe-area,content-safe-area}-inset-{top,bottom,left,right}`.
  Every input has an iOS-default fallback for light and dark, so the browser dev mode and
  old clients work.
- Binding: one adapter, `src/shared/lib/telegram-theme.ts`, binds them with SDK v1
  (`bindThemeParamsCSSVars`) and sets the `dark` class from `themeParams.isDark`. The
  SDK 3 branch replaces this one file with `themeParams.bindCssVars()` /
  `viewport.bindCssVars()`. No token or component reads the SDK.
- Semantic tokens (`src/app/_styles/tokens.css`): `--ds-bg`, `--ds-surface`, `--ds-text`,
  `--ds-text-secondary` (hint mixed 25% towards text: 5.4:1 light, 8:1 dark, where raw hint is
  3.3:1 on white), `--ds-text-tertiary`, `--ds-accent`, `--ds-on-accent`, `--ds-link`,
  `--ds-separator`, and `--ds-{success,warning,danger}` plus `-bg` tints. Status colours are
  fixed, not taken from Telegram, because `destructive_text_color` (#ff3b30) is 3.6:1 on
  white. Measured: light 7.4 / 6.9 / 6.9:1 on white and ≥5.7:1 on their tints; dark
  ≥5.1:1 on tints over #1c1c1e. The filled danger button is white on #cf222e (5.4:1) or #da3633 (4.6:1).
- The shadcn names (`--background`, `--primary`, `--card`, ...) are re-pointed at the
  semantic tokens, so screens not yet migrated pick up the Telegram theme too.
- Scales: type (`text-display` 40/44 amount, `title1` 28, `title2` 22, `title3` 20,
  `headline` 17 semibold, `body` 17, `callout` 16, `subhead` 15, `footnote` 13,
  `caption` 12), radius (`sm` 8, `md` 10, `lg` 12, `xl` 16, `2xl` 20), elevation
  (`shadow-e1` cards in light, `shadow-e2` sheets), 4 px spacing grid (Tailwind default).
- Known limit: Telegram's default accent pair (white on #2ea6ff) is 2.6:1. We keep the
  user's `button_color` for native feel (Telegram's own MainButton uses the same pair).

## Components (prototype)
`Button` (primary filled / secondary tinted / ghost / destructive / plain, sizes, loading,
`asChild`), `Section` + `Cell` (iOS inset grouped list), `Amount` (tabular figures,
token suffix, skeleton while undefined), `Skeleton` (token colours, shimmer off under
reduced motion), `EmptyState`, `InlineStatus` (info/success/warning/danger, icon + text,
never colour alone) and toast styling on the same tokens.

Applied to Home, Send, Onboarding and Wallet setup. UI only, no logic changes. The theme
toggle is removed from Home: the theme follows Telegram.

## Out of scope
Copy changes beyond button capitalisation, BottomButton/MainButton (SDK branch), the
remaining screens, i18n of new strings (the prototype reuses existing keys and English
fallbacks).

## Risks and rollout
- `color-mix()` needs iOS 16.2+ or Chromium 111+. Older Telegram WebViews show
  the fallback (no tint): check the Sentry user agents before merging.
- Pages edited here overlap with sprint1/trust WS A/B (Home, Send, setup, onboarding).
  Merge order: land the tokens and shared components first (no page edits), then
  re-apply the page changes on top of sprint1.

## Verification
tsc, eslint and build pass. Before/after screenshots at iPhone 13 size in light and dark.
