---
name: gasless-ui
description: UI system for the Gasless Telegram Mini App (TRON USDT wallet). Load before building, changing or reviewing any screen, component, copy, colour or animation in this repo. Covers Telegram UI (TGUI) components and our wrappers, Telegram Wallet-style screen templates, theme tokens, motion spec, haptics and BottomButton, copy rules, and a review checklist.
---

# Gasless UI

The app must look and feel like Telegram Wallet. Users must read it as part of Telegram,
not as a website. Decision and background: `docs/specs/005-design-system.md`.

References (open them before building a screen):
- `docs/design/references/tg-wallet-home-light.png`: Home, light
- `docs/design/references/tg-wallet-home-dark.png`: Home, dark
- `docs/design/references/tg-wallet-asset-light.png`: asset detail

Live examples in code: `src/widgets/wallet-home/` (Home and asset detail).

## Principles
1. **One primary action per screen.** It is the filled accent Button or the Telegram
   BottomButton. Everything else is `bezeled`, `plain` or a Cell.
2. **Wallet hierarchy, top to bottom:** big number (balance or amount), round actions,
   content in inset sections, history sheet. The number is the hero. Nothing competes with it.
3. **Telegram owns the colours.** Use only theme params (`tg-*`, `ds-*` Tailwind colours).
   No hex values in components. No theme toggle. Light and dark come from Telegram.
4. **Native parts first.** Use a TGUI component when one exists (see `components.md`).
   Write custom UI only for the gaps listed there.
5. **Show the state, never a placeholder string.** Use a skeleton while loading. Use a
   Placeholder with one action for empty and error. Never show "-", "NaN" or a bare "USDT".
6. **Short, plain copy.** Product promise: your own address, fee about $1, no TRX needed. See `copy.md`.
7. **Motion explains navigation.** Never decorate with it. Use transform and opacity only, and respect reduced motion. See `motion.md`.

## Files in this skill
| File | Use it for |
|---|---|
| `components.md` | TGUI components, our wrappers, props that matter, gotchas |
| `templates.md` | Screen templates: home, asset detail, send, confirm, result, receive, history, settings, empty/error/loading |
| `tokens.md` | Theme params, Tailwind colour names, type ramp, spacing, radius, status colours |
| `motion.md` | Durations, springs, transition per navigation, haptics, BottomButton |
| `copy.md` | Copy rules and approved strings |
| `checklist.md` | Do / don't list and the review checklist (run it before you call a screen done) |

## Setup facts (do not re-discover)
- `AppRoot` in `src/app/_providers/index.tsx` receives `appearance` and `platform` from
  `src/shared/lib/telegram-theme.ts`. That file is the only place that touches the SDK for theme.
- CSS order in `src/app/_styles/globals.css`: TGUI styles, then `tokens.css`, then Tailwind.
  Do not move these imports.
- Tailwind classes passed as `className` override TGUI. TGUI typography sets its own colour
  and weight, so override with `!` when needed (`!text-[44px]`).
- Never write `text-[var(--tgui--hint_color)]`. Tailwind turns `_` into a space. Use `text-tg-hint`.

## Verify
Run `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint src` and `npm run build`.
Screenshot the screen in light and dark at 390x844 (iPhone 13) and compare it with the references.
