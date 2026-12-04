# Tokens

Source: `src/app/_styles/tokens.css`, `tailwind.config.js`. Inputs are only the plain CSS vars
that the Telegram SDK binds. Each has an iOS fallback for browser dev mode.

## Telegram theme params (bound by the SDK)
`--tg-theme-bg-color`, `secondary-bg`, `section-bg`, `text`, `hint`, `subtitle-text`, `link`,
`accent-text`, `button`, `button-text`, `destructive-text`, `section-header-text`,
`section-separator`, `header-bg`, `bottom-bar-bg` (all `--tg-theme-<name>-color`).
Safe areas: `--tg-viewport-safe-area-inset-*` and `--tg-viewport-content-safe-area-inset-*`.
SDK v1 binds them with `bindThemeParamsCSSVars`. SDK 3 uses `themeParams.bindCssVars()` and
`viewport.bindCssVars()`. Components never read `--tg-theme-*` directly.

## Tailwind colour names
| Class | Meaning | Use |
|---|---|---|
| `bg-tg-secondary-bg` | Page background (grey in light) | Page body behind sections |
| `bg-tg-section` | Section / card surface | Asset cards, history sheet |
| `text-tg-text` | Main text | Default |
| `text-tg-hint` | Secondary text | Subtitles, captions, "$" in the balance |
| `text-tg-subtitle` | Section subtitles | Rarely needed, TGUI sets it |
| `text-tg-link`, `bg-tg-accent` | Accent | Round actions, links, "See all" |
| `text-tg-destructive` | Telegram red | Destructive Cell text |
| `text-ds-success` | Received, done (AA: #116329 light / #3fb950 dark) | "+120 USDT", "Received" |
| `text-ds-warning` | Needs attention | Low TRX, pending |
| `text-ds-danger` | Error text (AA) | Field errors, failed status |
| `bg-ds-danger-solid` | Destructive filled button | "Delete wallet" confirm |
Do not use Telegram Wallet's bright green for text. It is 2.2:1 on white.

## Type ramp (Tailwind `text-*`)
`display` 56/60 bold (home balance) · `title1` 34 · `title2` 28 · `title3` 22 · `headline` 17 semibold ·
`body` 17 · `callout` 16 · `subhead` 15 · `footnote` 13 · `caption` 12.
Prefer TGUI typography (`LargeTitle`, `Title`, `Headline`, `Text`, `Subheadline`, `Caption`)
inside TGUI layouts. Use the Tailwind ramp only in custom parts. Money is always `tabular`
(tabular-nums).

## Shape and space
- Radius: `rounded-2xl` (16) for asset cards; `rounded-t-[20px]` for the history sheet;
  `rounded-full` for round actions and coin icons; TGUI handles its own.
- Page side padding: 16 px (`px-4`). The gap between asset cards is 10 px. Sheets bleed full width.
- Safe areas: `pb-safe-bottom` / `pt-safe-top`. Never hard-code a notch offset.
- Elevation: almost none. `shadow-e1` for a lifted card, `shadow-e2` only for floating sheets.

## Icons
lucide-react, 24 px in round actions (white on accent), 20 px in Cells. Coin icons: 48 px in
rows, 96 px on asset detail. Address avatars: `AddressAvatar` (hue from the address + two letters).
