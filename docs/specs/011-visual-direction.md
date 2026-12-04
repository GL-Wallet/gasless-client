# 011: Visual direction: Telegram-native, with Walt-style art
Status: draft (prototype on branch `proto/visual`, dev route `/__visual`).
Backlog: owner requests 2026-12-04 (own illustrations like Walt, Walt-style onboarding, Fluid Functionalism review). Decision 2026-12-04: "keep tg direction, with Walt stuff".
Repos: gaslesswallet
Builds on: [005 design system](005-design-system.md) (TGUI, tokens on Telegram themeParams, system fonts, motion rules)

## Problem
The app looks plain: Telegram's colours and type, no pictures. Walt (ex. Telegram Wallet)
shows what users now expect from a wallet Mini App: a blue welcome with 3D coins,
animated emoji stickers on every key step (a monkey covering its eyes on the passcode),
a phone mockup for Add to Home Screen, a check on success. The owner wants that feel
while staying Telegram-native. Two custom identities (Volt: lime, Unbounded, a mascot;
Weightless: ultraviolet glass) were prototyped first and rejected.

Hard constraints: Telegram theme compatibility (light/dark, themeParams) and performance
on low-end Android WebViews. Money logic is out of scope.

## Decision
- **Colours: themeParams only.** `--ds-*` from `tokens.css` (button_color, bg, secondary_bg, hint, link, destructive). No brand palette. The Telegram-blue gradient (`HeroSurface`, `.tg-hero`, built from button_color) appears only on hero surfaces: welcome and add to home, like Walt.
- **Type: the system font** (SF Pro on iOS, Roboto on Android), as 005 already says. Walt sizes: 28 px bold step titles, 17 px body, 13 px legal and captions.
- **Components: Telegram UI.** Button (`filled`, `bezeled`, `plain`, `white` on hero), Section/Cell, Placeholder for states, SegmentedControl, Switch, Avatar.
- **Motion: Walt timing.** 160 ms crossfade between screens and states; `CALM_SPRING` (bounce 0, 350 ms) for every move; `POP_SPRING` (bounce 0.45) only for the success check. No confetti.
- **Art: Walt-like, ours or MIT.** Glossy 3D coins drawn in code on the blue hero; Fluent Emoji (Microsoft, MIT) as the animated-emoji stickers; no mascot.

## Change (prototype)
`/__visual` (dev only, mounted in App.tsx before the startup loaders, no backend) shows:
onboarding 1-5 as static frames plus a live flow with the 160 ms crossfade, home
(balance, actions, SegmentedControl, cells), and states (transfer sent with the check
pop, first USDT received, empty, connect wallet, load error).

Files:
- `src/shared/ui/illustrations/`: components with stable names (table in [ASSETS.md](../design/ASSETS.md)). `Sticker.tsx` (player), `sticker-registry.ts` (files, `STICKER_FOR` moment map), `motion.ts` (springs), `HeroSurface.tsx`, `illustrations.css` (`.tg-hero`, calm loops), `stickers/` (WebP + LICENSE).
- `src/pages/(dev)/visual/VisualShowcasePage.tsx`: the showcase.
- No new dependencies: `package.json` and the lockfile equal `feat/tgui`. `vite.config.ts`, `eslint.config.js`, `tailwind.config.js` are back to `feat/tgui`.

Production builds are unchanged: only the DEV-only showcase imports the illustrations today.

### Stable names for the UI agents
`WelcomeCoins`, `VaultShield`, `BiometryScan`, `HomeScreenMockup`, `StateArt` keep their names and props
(`StateArt scene`, `size`, `playKey`). What changed inside:
- `VaultShield` renders the `locked` sticker (was a code-drawn padlock).
- `StateArt` renders a sticker per scene: empty `mailbox`, success `party-popper`, connect `link`, error `thinking-face` (was glass orbs).
- New: `HeroSurface`, `Sticker` with `STICKER_FOR` (`passcodeIntro`, `passcodeEntry`, `success`, `successCheck`, `error`, `warning`, `empty`, `connect`), `CALM_SPRING`, `POP_SPRING`.
- Removed: `Mascot` (Zip). The passcode screen uses `<Sticker name={STICKER_FOR.passcodeEntry} plays={true} />`.

Usage notes:
- Hero screens: `<HeroSurface>` + `WelcomeCoins` / `HomeScreenMockup`, CTA `Button mode="white"` with a text colour (TGUI sets none; the showcase uses `color-mix(in srgb, var(--ds-accent) 70%, #000)`, >= 5:1 on white). Set `miniApp.setHeaderColor` / `setBackgroundColor` to button_color on enter and back on leave.
- TGUI `SegmentedControl` is `height: 100%`: wrap it in a plain `div` inside flex columns.
- Never a sticker on money-at-risk states (send failed, outcome unknown): those keep the plain ErrorState from 002. `StateArt error` is for load or network errors only. "Show again" exists in the showcase only.

## Illustrations
- **Welcome coins**: our own SVG, glass-blue coins coloured from button_color (a custom Telegram theme recolours them), embossed generic glyphs ($, bolt for "no gas", send arrow), gloss bands, rim ticks, lens sparkles. Not Tether, TRON, TON or Walt marks, not Walt's coin drawing.
- **Stickers**: Microsoft Fluent Emoji. Animated set (`microsoft/fluentui-emoji-animated`, MIT) for see-no-evil monkey, party popper, thinking face; the 3D set (`microsoft/fluentui-emoji`, MIT) for locked, check mark, mailbox, link, warning, shield, plug, which have no animated version. Correction to the earlier note: the animated Fluent set is MIT; only third-party re-packs lack a licence.
- **Biometry**: our thin accent-colour Face ID glyph with brackets, a single scan and the check pop.
- **Phone**: our generic phone, cropped at the top like Walt's, abstract tiles, our proposed icon in the dock.

Sticker player (`Sticker`):
- Still: an `<img>` (2-3.5 KB), fades in, floats 5 px (CSS, paused off screen).
- Animated: shows the poster (3-5 KB), fetches the animated WebP only when on screen, visible and motion is allowed. Each play gets a fresh object URL (restarts the animation), the poster returns after `ms x plays`. Off screen or hidden: back to the poster. Reduced motion (live): poster only.
- Decorative (`aria-hidden`); the screen's text carries the meaning.

## Fluid Functionalism (FF): verdict
Facts (fluidfunctionalism.com, registry, 2026-12-04): shadcn registry (not npm), MIT ((c) 2026
Micka Touillaud), 37 components; needs Tailwind v4 (we have 3.4.7), Inter variable,
`@base-ui/react`; Fluid Hover is mouse-only (`onMouseEnter/Move/Leave`); 36/28 px controls,
13 px body; monochrome primary. Vendoring into Tailwind 3 worked (earlier commits on this branch).

**Verdict for the Mini App: none of it.** Next to TGUI, FF's pieces do not look Telegram-native:
Tabs vs TGUI SegmentedControl (platform skins, iOS raised pill), Switch vs TGUI Switch (iOS/Android
skins), Badge and InputCopy vs TGUI Cells. They also need Inter and `@base-ui/react` (~57 KB gz with
floating-ui). The vendored copy and its deps are removed. **Keep FF as the candidate for the web
`/send` and `/pay` pages** (desktop browsers, hover matters), ideally a separate Vite entry on Tailwind 4.

## Components worth borrowing
| Need | Source | Licence | Effort |
|---|---|---|---|
| Animated number | `@number-flow/react` (in use) | MIT | done |
| Success check pop | `Sticker check-mark entrance="pop"` | MIT / ours | done |
| Passcode / amount keypad | showcase keypad (iOS-style keys with letters), shared with amount entry | ours | 1 day |
| States | TGUI `Placeholder` + `StateArt` | MIT | done |
| Slide-to-confirm | motion `drag="x"` + haptic | ours | 1 day |
| QR reveal | `react-qr-code` (in use) + clip-path reveal + `GaslessMark` | MIT / ours | 0.5 day |
| Toast | TGUI Snackbar or `sonner` | MIT | 0.5 day |
| Bottom sheet | TGUI Modal (vaul, in use) | MIT | done |
| Skeletons | TGUI Skeleton | MIT | done |

## Performance budget
- Code-drawn art: ~4 KB of code, CSS transform/opacity loops, paused off screen, still under reduced motion.
- Stickers: stills 1.5-3.5 KB; animated 158-215 KB each, lazy (poster first, fetched only when shown, cached). At most one animated sticker per screen. That is above 005's 60 KB per-screen art budget: accepted for onboarding and success moments only; the Noto Lottie fallback is ~5-12 KB gz + lottie-web 46.5 KB gz once.
- Fonts: none. Dependencies: none added.
- Hero gradient: two CSS gradients, no blur, no images.

## Contrast
White text on the hero bottom stop (button_color 70% + black): 4.9:1 (#2ea6ff, #50a8eb), 5.1:1 (#40a7e3), 7.1:1 (#007aff). Hero titles (28-30 px bold, large text) sit higher, >= 3:1. Hero CTA text on white: >= 5:1 for the same blues. Everything else is Telegram's own palette.

## Archived
Volt and Weightless identities, the Zip mascot, the orb `StateArt`, the code-drawn vault,
Noto stickers + lottie-web, Inter and Unbounded, vendored FF: removed from the tree, kept in
git history at `f315901` on `proto/visual`.

## Out of scope
Production screens, money logic, the final logo and app icon, i18n of the showcase copy.

## Risks and rollout
- Visual only; the showcase is DEV-only.
- Animated stickers are heavy on slow networks: the poster shows at once and the screen never waits for them.
- Fluent stickers belong to a genre users know from Telegram. They are Microsoft's MIT art, not Telegram's; keep it that way (no Telegram animated emoji files).

## Verification
- `npx vite --mode browser --port <free port>`, open `https://localhost:<port>/__visual`, switch OS light/dark.
- Screenshots: `light|dark` x onboarding frames 1-5 + live flow, home, states (Playwright, iPhone UA, 400 px).
- `npx tsc -p tsconfig.app.json --noEmit`, eslint clean on the changed files.
