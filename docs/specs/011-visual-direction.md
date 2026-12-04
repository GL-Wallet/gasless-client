# 011: Visual direction: a Gasless identity, illustrations, Fluid Functionalism
Status: draft (prototype on branch `proto/visual`, dev route `/__visual`). Owner picks an identity.
Backlog: owner requests 2026-12-04 (own illustrations like Walt, "cool wallet", Fluid Functionalism preset, Walt-style onboarding)
Repos: gaslesswallet
Builds on: [005 design system](005-design-system.md) (TGUI, tokens on Telegram themeParams, motion rules)

## Problem
The app has no identity of its own: Telegram's blue, system type, no pictures. Walt
(ex. Telegram Wallet) shows what users now expect from a wallet Mini App: a branded
welcome, animated stickers on every key step, a mascot on the passcode, a celebration
after a send. The owner asked for (1) our own illustrations, (2) borrowing from React
UI libraries, (3) Fluid Functionalism with a set preset, (4) not anchoring on the
current look: "Gasless should be a cool wallet", (5) a Walt-style onboarding with our
own art.

Hard constraints: Telegram theme compatibility (light/dark from themeParams) and
performance on low-end Android WebViews. Money logic is out of scope.

## Change (prototype)
`/__visual` (dev only, App.tsx, before the startup loaders, needs no backend) shows two
contrasting identities on the same screens: onboarding (welcome, passcode intro,
passcode keypad, biometry, add to home), home (balance card, actions, activity), Fluid
Functionalism controls, and four state placements (empty, confirmed transfer, connect
wallet, error). `?d=volt|weightless` selects the identity.

Files:
- `src/shared/ui/illustrations/`: production-ready illustration components, stable names (ASSETS.md).
- `src/shared/fluid/`: Fluid Functionalism, vendored (5 components + their libs, upstream LICENSE).
- `src/pages/(dev)/visual/`: the showcase and `directions.css` (both identities' tokens).
- `vite.config.ts`: `lottie-web` gets its own chunk; the obfuscator's include/exclude are explicit. `eslint.config.js`: ignore vendored FF and Lottie JSON. `tailwind.config.js`: FF state colours, `duration-80`, `pointer-coarse:`.

Production builds are unchanged: the route, FF, the fonts and the stickers are only
reachable from the DEV-only showcase (`import.meta.env.DEV` is a build-time constant).

## 1. Two identities

Both keep page background, surfaces, text and separators on the Telegram theme (`--ds-*`).
Only the brand layer is fixed, with a light and a dark value checked for contrast.

| | A. Volt | B. Weightless |
|---|---|---|
| Idea | Energy without gas: kinetic, loud, sticker-native, a little rebellious | Weightless money: airy, premium, light and glass |
| Colour | Volt lime `#C6F432` + ink `#0E110D`. Light: ink surfaces carry lime and ink carries accents (lime on white is 1.3:1, never a fill or text there). Dark: inverted, lime surfaces with ink text | Ultraviolet `#5B3DF5` to electric violet `#8A2BE2` (kept away from Telegram blue), rose `#FF7AC6` only as light. Full-bleed screens are deep night `#14092E` with ultraviolet light. Dark: buttons `#9A8AFF` with ink text |
| Type | Unbounded (wide, heavy) for display, amounts and CTAs (sentence case: caps overflow in ru/uk); Inter for text | Inter only: thin 300 for big numerals, 550 for titles, tight tracking |
| Shape | Squircle actions, 28 px cards, pill CTAs | Round actions, 32 px cards, pill CTAs |
| Illustration | One flat, outlined language: Zip the mascot carries every state (idle, hide, happy, wave, oops), coins and vault in the same line style; confetti in lime/ink | Glass-orb art (`StateArt`), Zip in glass (no outline, gradient volume), aurora light behind the hero, no confetti: rings bloom |
| Motion | Bouncy springs (press 0.94, damping 14), stickers, confetti | Slow critically damped (press 0.98, damping 40), drifting aurora, thin numerals rolling |
| Risk | Lime is polarising; needs discipline to stay readable in light theme | Close to many fintech brands (Revolut-like gradients); less "Telegram-native" |

Contrast (WCAG): every text pair >= 4.5:1, large numerals >= 3:1. Volt: lime/ink 14.8:1, ink on
`#F2F2F7` 17:1, lime on `#1C1C1E` 13.3:1, lime on white 8% over dark 11:1. Weightless: white on
`#5B3DF5` 6.1:1, white on the card gradient >= 5.2:1 (stops `#6A4BFF`, `#4B2BE0`, `#8A2BE2`; the
22% rose glow corner, which holds no text, is 4.5:1 at its peak), `#5B3DF5` on its 12% tint 5.1:1,
`#0B0A1F` on `#9A8AFF` 6.9:1, `#B9A8FF` on its dark tint 6.1:1, white on `#14092E` 19:1.

**Recommendation: Volt**, with Zip. It is the one that does not look like every other
wallet, it fits Telegram's sticker culture, and the inversion (ink in light, lime in dark)
keeps it readable in both themes. Weightless is the safer premium fallback, but it sits
closer to Walt and generic fintech gradients. Do not mix the two art languages: one
identity, one illustration style.

Telegram integration for a chosen identity:
- Full-bleed brand screens (welcome, add to home) set the header and background colour
  with `miniApp.setHeaderColor` / `setBackgroundColor` to the brand colour on enter and
  back to `secondary_bg_color` on leave (005 keeps the theme key for normal screens).
- The brand layer is a handful of CSS variables (`--gl-*` in `directions.css`); TGUI and
  FF pick it up through `--tgui--button_color`, `--tgui--link_color`, `--fluid-accent`.
  Move the chosen set into `tokens.css`.
- Fonts: 005 chose system fonts only. A brand display face is the price of an identity:
  one woff2 per script, `font-display: swap`, display roles only (Unbounded latin 51 KB +
  cyrillic 31 KB, loaded by unicode-range). Body text can stay on the system font.

## 2. Illustration strategy

- **Mascot: yes, Zip.** A round charge with a spark on top, two mitts. It covers its eyes
  while you type the passcode (`hide`), peeks (`peek`), cheers (`happy`), worries on safe
  errors (`oops`). Drawn in code: themeable, 1-2 KB, no runtime, crisp at any size. Next
  step: a commissioned Zip sticker set (TGS, 512 px, 60 fps, <= 64 KB) that works both in
  the app (`Sticker`) and in the bot's chat messages after a send.
- **Code-drawn SVG for structural art** (welcome coins with our own G and spark glyphs,
  vault padlock, biometry, phone mockup, orb states): ours, theme-aware, ~6.3 KB gz for all of them.
- **Lottie player for the sticker set** (`Sticker`): the slot for our own Zip TGS/Lottie set.
  Noto Animated Emoji (CC BY 4.0) are placeholders only: their glossy 3D look clashes with
  Zip's flat line style, so no identity screen uses them. Lottie JSON is 2-12 KB gz per
  file, smaller than animated WebP (190 KB-1 MB).
- **Never** Telegram's animated emoji or other sticker packs, Walt's art, or real token logos in art.

Survey (details and licences in [ASSETS.md](../design/ASSETS.md)):

| Source | Licence / cost | Fit |
|---|---|---|
| Telegram stickers (TGS = gzipped Lottie) | Owned by Telegram / pack authors | Format yes (play with lottie-web after `DecompressionStream('gzip')`), content no. Make our own pack: bot + app |
| Noto Animated Emoji | CC BY 4.0, free | Used now for stickers; credit required |
| LottieFiles free | Lottie Simple License, per file | Hit and miss, generic |
| dotLottie (`@lottiefiles/dotlottie-web`) | MIT, WASM renderer | Only if we need theming slots or state machines; the WASM costs more than lottie-web light for 4 small files |
| 3dicons.co / Fluent 3D emoji | CC0 / MIT | Good static 3D objects for the web /pay pages; Fluent's animated set is not openly licensed |
| unDraw, Open Peeps, Humaaans, Storyset | unDraw licence / CC0 / CC0 / attribution | Flat people, off-brand for a wallet; Storyset needs attribution |
| AI-generated set | Ours under paid tiers' terms | Good for the final sticker pack: one style prompt (Zip turnaround sheet), vectorise (Recraft SVG) then animate |
| Rive | Runtime MIT, editor free tier | Interactive Zip later (eyes follow the keypad); WASM runtime, only once Zip is final |

Placements: onboarding 1-5 (WelcomeCoins, VaultShield, Mascot, BiometryScan,
HomeScreenMockup), empty home (Mascot idle / StateArt empty), confirmed transfer
(Mascot happy + confetti / StateArt success), connect wallet (Mascot wave / StateArt
connect), load or network errors (Mascot oops / StateArt error), notifications
prompt (Mascot happy), referral (WelcomeCoins), payment-link web pages (WelcomeCoins hero).
Never a playful sticker on money-at-risk states (send failed, outcome unknown): those
keep the plain ErrorState from 002. A "Replay" or "Play again" control never ships on a
real result screen (it reads as "send again"); it exists in the showcase only.

## 3. Fluid Functionalism (FF)

Facts (fluidfunctionalism.com docs + registry, 2026-12-04):
- Install: shadcn registry, not npm. `npx shadcn add https://www.fluidfunctionalism.com/r/base/<name>.json`, copies source into `components/ui`, `lib`, `hooks`. 37 components (Button, Tabs, InputCopy, Switch, Badge, Dialog, Dropdown, Select, Combobox, CommandMenu, Calendar, DatePicker, DataTable, Sidebar, Tooltip, ...), plus systems: Fluid Hover, Motion (3 springs), Reveal, Sizes, Surfaces, Typography.
- Licence MIT ((c) 2026 Micka Touillaud), GitHub mickadesign/fluid-functionalism, ~1.2k stars, active daily.
- Needs: Tailwind v4, `@/` alias, Inter variable with opsz + wght axes, `motion`, `class-variance-authority`, `lucide-react`; Base UI flavour `@base-ui/react ^1.9` (peer React 17-19). The preset maps to `FluidProvider shape="pill" size="default" icons={untitleduiIcons}`, `--fluid-accent`, `next-themes` system theme.
- Untitled UI icons (the preset's icon set): npm says MIT but the package LICENSE forbids redistribution and derivative icon libraries. The prototype keeps FF's default Lucide (ISC, already a dependency). Use Untitled UI only after a licence check.
- Fluid Hover is mouse-only: the handlers are `onMouseEnter/Move/Leave`, so on touch nothing glides; selection pills still animate on tap. Scrollbars use native scroll on touch.
- Sizes: 36 px default / 28 px compact controls, 13 px body. Desktop density, below Telegram's 44 px targets and 15-17 px text.
- Primary button is monochrome (foreground fill), not the accent.

Our repo is on **Tailwind 3.4.7**, so the CLI cannot install FF as is. Vendoring works:
the registry JSON is copied into `src/shared/fluid` with imports rewritten, its CSS
variables written as plain CSS (`fluid.css`, bound to `--ds-*`), and three Tailwind 3
gaps filled in `tailwind.config.js` (`bg-hover/active/selected`, `duration-80`,
`pointer-coarse:`). React 18 types needed 4 small type-only patches (marked
"Vendoring patch"). Phone fit: `--fs-*` tokens raised to 15/20 body, CTAs given `h-11`.

Cost, measured with esbuild (gz): FF code for Button, Tabs, Switch, InputCopy, Badge +
provider ~15 KB; Tabs, Switch, InputCopy, Badge with Base UI and floating-ui ~57 KB
(motion and lucide already shipped). Inter opsz latin 73 KB woff2. Vendored with the
upstream MIT `LICENSE` and a header per file; `fluid.css` focus ring changed to 2 px
without a border-radius override (it squared off pill buttons).

**Verdict: mix, FF is a source, not the system.**
- Keep TGUI for in-app structure: lists, cells, sections, modals, platform skins (iOS / Android "base"). It is what makes the Mini App feel native.
- Take from FF selectively, vendored: Tabs (segmented with gliding pill), InputCopy (address), Switch, Badge, the Reveal/skeleton swap, the Motion spring tokens, and the icon-draw/check patterns. Skip Fluid Hover in the app (no hover on phones).
- Use FF fully on the web `/send` and `/pay` pages (desktop and mobile browsers, mouse hover matters there). A separate Vite entry for those pages could even use Tailwind 4.
- Not FF-only: no platform skins, desktop sizes, monochrome primary, a Tailwind 4 migration of the whole app for components TGUI already covers.

## 4. Components worth borrowing

| Need | Source | Licence | Copy-in effort |
|---|---|---|---|
| Animated number | `@number-flow/react` (in use) | MIT | done |
| Slide-to-confirm | build: motion `drag="x"` + `dragConstraints`, haptic at the end; no good off-the-shelf one | ours | 1 day |
| Success check | pathLength draw (FF CheckboxGroup/CodeBlock pattern; our `StateArt success`, `BiometryScan`) | MIT / ours | done |
| Shimmer | Magic UI Animated Shiny Text / Shimmer Button (already in `src/shared/magicui`) | MIT | done |
| QR reveal | `react-qr-code` (in use) + motion clip-path reveal + `GaslessMark` in the centre | MIT / ours | 0.5 day |
| Amount keypad | build once, shared with the passcode keypad (prototype in `/__visual`) | ours | 1 day |
| Token picker | TGUI Modal + Cells in the app; FF Combobox on web | MIT | 0.5 day |
| Toast | `sonner` (replace react-hot-toast; stacking, swipe) or TGUI Snackbar | MIT | 0.5 day |
| Bottom sheet | vaul via TGUI Modal (in use) | MIT | done |
| Skeletons | FF Reveal `.reveal-swap` + shadcn Skeleton | MIT | 0.5 day |

Also worth a look: motion-primitives (MIT: TextEffect, MorphingDialog), animate-ui (MIT:
animated icons), Origin UI (MIT: inputs), Kokonut UI (MIT). Aceternity UI's free set is
heavy (big canvases, blur): web marketing only, check its licence per component.

## 5. Performance budget

- Code-drawn art: CSS loops (transform/opacity, plus one stroke-dashoffset), no `filter: blur` on large areas (the aurora uses pre-blurred radial gradients). Loops on SVG children repaint their small SVG, so every loop pauses off screen (`useOffscreenPause`) and stops under `prefers-reduced-motion`; the mascot blink is CSS too, and the wave plays 3 times. One-shot moves follow `MotionConfig reducedMotion="user"`.
- Stickers: lottie-web light (46.5 KB gz) in its own `lottie` chunk, imported from a `.tsx` file: rollup-obfuscator only transforms `.js/.ts` (now explicit in `vite.config.ts`, gotcha 13 in 005), so that import is not mangled. Side effect worth knowing: `.tsx` source is not obfuscated at all today. JSON is fetched, not bundled, <= 15 KB gz each; plays only on screen and while the app is visible, follows reduced-motion live, and replays on the loaded player.
- Raster, if any: AVIF with WebP fallback, <= 40 KB per hero, `loading="lazy"` below the fold, explicit width/height.
- Fonts: one display face, woff2, unicode-range subsets, `font-display: swap`; preload the latin file of the chosen display face or add `size-adjust` fallback metrics, or headings reflow when it arrives.
- Budget per screen: <= 60 KB gz of new art + code beyond the shared bundle; first paint never waits on art (boxes are reserved, art fades in).

## Review fixes (2 reviewers, 2026-12-04)
Visual and brand: coins redrawn with our own G and spark glyphs and a ridged rim (they read
as Tether/TRON marks); Zip's hands darker and 1.3x larger, eyes squint and head tilts while
hiding; Weightless moved off Telegram blue (electric violet) with a dark full-bleed hero and
left-aligned welcome type, so it no longer echoes Walt's welcome; Volt uses Zip for every
state (no glossy Noto stickers); vault is a padlock (it read as a clock); biometry ends on
face + check badge; orb highlight white, empty orb shows a receive arrow; phone bezel ring;
Volt dark secondary buttons neutral (not olive); Volt light accents in ink; charge bars
removed; sentence-case CTAs; balanced headings; "Fees paid in USDT".
Performance, licensing, a11y: Untitled UI removed (licence), FF LICENSE and headers added,
CC BY link and "unmodified" in credits, Weightless glow cut to 22% (contrast), focus ring
2 px without radius override, sr-only live region for passcode progress, `aria-labelledby`
for groups and frames, mark hidden next to its own name, loops paused off screen, CSS blink,
finite wave, Sticker replay without refetch and live reduced-motion.

## Out of scope
Changing production screens, money logic, the final logo, i18n of the showcase copy
(sample English strings; real screens use en/ru/uk keys).

## Risks and rollout
- Visual only; no money flow. The showcase is DEV-only.
- `vite.config.ts` gains a `lottie` manual chunk: verify on the next production build that the `Sticker` import resolves to that chunk.
- Fonts conflict with 005 ("system fonts only"): owner decision.
- CC BY stickers need an in-app credit before they ship.

## Verification
- `npm run dev:browser -- --port 5310`, open `https://localhost:5310/__visual?d=volt` and `?d=weightless`, switch OS light/dark.
- Screenshots: `volt|weightless` x `light|dark` x `full|onboarding|home|states|sticker-slot` plus the passcode `hide` state (Playwright, iPhone UA, 400 px wide).
- `npx tsc -p tsconfig.app.json --noEmit`, eslint clean on new files.
