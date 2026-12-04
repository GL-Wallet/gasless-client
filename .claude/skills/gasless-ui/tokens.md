# Tokens

Source: `src/app/_styles/tokens.css`, `tailwind.config.js`. The inputs are the `--tg-theme-*`
CSS vars the SDK binds (`initTelegram()`); each has an iOS fallback for browser dev mode.
Components never read `--tg-theme-*` or `--tgui--*` directly: use the Tailwind names below.

## Telegram theme params (bound by the SDK)
`--tg-theme-bg-color`, `secondary-bg`, `section-bg`, `text`, `hint`, `subtitle-text`, `link`,
`accent-text`, `button`, `button-text`, `destructive-text`, `section-header-text`,
`section-separator`, `header-bg`, `bottom-bar-bg` (all `--tg-theme-<name>-color`).
Bound by SDK 3 `themeParams.bindCssVars()` and `viewport.bindCssVars()` in `src/shared/lib/telegram/init.ts`.

## Tailwind colour names
`tg-*` and `ds-*` both resolve to `--ds-*` vars on `:root`, so they also work in portals
(toasts, modals). `tg-*` is the Telegram name, `ds-*` adds AA-safe status colours.
| Class | Meaning | Use |
|---|---|---|
| `bg-ds-bg` = `bg-tg-secondary-bg` | Page background (grey in light) | Page body, Modal body |
| `bg-tg-section` = `bg-ds-surface` | Section / card surface | Asset cards, history sheet |
| `text-ds-text` = `text-tg-text` | Main text | Default |
| `text-ds-text-secondary` | Secondary text, AA (4.5:1) | Captions, hints, subtitles, 13 px labels |
| `text-tg-hint` | Raw Telegram hint (3.3:1 on white) | Only decoration: "$" in the balance, chevrons, icons |
| `text-tg-link`, `bg-ds-accent`, `text-ds-on-accent` | Accent | Round actions, links |
| `text-ds-link-strong` | Accent mixed toward text, AA at 13 px | Round-action labels, small links |
| `text-ds-destructive` = `text-tg-destructive` | Telegram red | Destructive Cell text |
| `text-ds-success` | Received, done (#116329 light / #3fb950 dark) | "+120 USDT", "Received" |
| `text-ds-warning` | Needs attention | Low TRX, unknown outcome |
| `text-ds-danger` | Error text (AA) | Field errors, failed status |
| `bg-ds-danger-solid` | Destructive filled button | "Remove wallet" confirm |

## Contrast exceptions (documented, accepted)
- Text on the accent / MainButton (`ds-on-accent` on `ds-accent`, white on #2ea6ff is 2.6:1). It
  is the user's Telegram pair, the same as Telegram's own MainButton. Do not darken it.
- Receive QR box is white in both themes (scanners need contrast). It is the only hard-coded white surface.
- Telegram Wallet's bright green is never used for text (2.2:1 on white).

## Type ramp (Tailwind `text-*`)
`display` 56/60 bold (home balance) · `title1` 34 · `title2` 28 · `title3` 22 · `headline` 17 semibold ·
`body` 17 · `callout` 16 · `subhead` 15 · `footnote` 13 · `caption` 12. System font stack
(SF / Roboto) only: no web fonts. Prefer TGUI typography inside TGUI layouts. Money is always
`tabular` (tabular-nums).

## Shape, space, safe areas
- Radius: `rounded-2xl` (16) asset cards; `rounded-t-[20px]` history sheet; `rounded-3xl` QR box;
  `rounded-full` round actions and coin icons; TGUI handles its own.
- Page side padding 16 px (`px-4`, MainLayout). Gap between asset cards 10 px. Sheets bleed full width.
- Safe areas: `--ds-safe-top` / `--ds-safe-bottom` (max of Telegram content-safe inset and
  `env()`), classes `pt-safe-top` / `pb-safe-bottom`. MainLayout already pads; Modals pad their
  bottom with `pb-[calc(var(--ds-safe-bottom)+16px)]`. Never hard-code a notch offset.
- Elevation: almost none. `shadow-e1` for a lifted card, `shadow-e2` only for floating sheets.

## Icons
lucide-react, 24 px in round actions (on accent), 20 px in Cells, 32 px tiles in Settings.
Coin icons 48 px in rows, 96 px on asset detail.
