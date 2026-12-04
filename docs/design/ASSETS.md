# Gasless visual assets

Every illustration, animation, font and icon set that ships in the app (or in the
`/__visual` dev showcase), where it comes from and under which licence.
Spec: [011-visual-direction](../specs/011-visual-direction.md).

Rules:

- Never copy Walt / Telegram Wallet artwork, mascots, stickers, logo or name. They are references for patterns only (`docs/design/references/walt/README.md`).
- Never use Telegram's own animated emoji or third-party sticker packs: Telegram or the pack author owns them.
- No official Tether or TRON logos in illustrations. The coins use generic glyphs. If we ever show the real logos (token lists), follow each brand kit and keep them unaltered.
- Add a row here in the same commit as the asset. Attribution-required assets (CC BY) must also be credited in the app (Settings > About > Credits, to add when the first one ships).

## Components (stable names)

Import from `@/shared/ui/illustrations`. The art behind a name can change without touching screens.

| Component | Where it goes | Source | Licence | Size (gz) | Motion |
|---|---|---|---|---|---|
| `WelcomeCoins` | Onboarding 1, welcome hero (full-bleed brand) | Drawn in code for Gasless. Generic glyphs, not the Tether/TRON logos | Ours | shared ~5.8 KB for all code-drawn art | CSS 3D sway, twinkles; stops on reduced motion |
| `VaultShield` | Onboarding 2, passcode intro | Drawn in code for Gasless | Ours | (above) | dial turns once (motion); sparkles |
| `Mascot` ("Zip"), moods `idle`, `hide`, `peek`, `happy`, `oops` | Onboarding 3, passcode entry (`hide` while typing, `happy` on 4 digits); empty home; safe errors | Drawn in code for Gasless, original character | Ours | (above) | springs for hands/mouth, blink, float |
| `BiometryScan` (`kind="face"\|"finger"`) | Onboarding 4, biometry opt-in | Drawn in code for Gasless | Ours | (above) | brackets in, scan sweep, check draws |
| `HomeScreenMockup` | Onboarding 5, Add to Home Screen | Drawn in code for Gasless. Abstract tiles, no real app icons | Ours | (above) | our icon pulses in the dock |
| `GaslessMark` (`variant="icon"\|"glyph"`) | Proposed app icon and mark | Drawn in code for Gasless (proposal, not final) | Ours | (above) | none |
| `StateArt` (`scene="empty"\|"success"\|"connect"\|"error"`) | Empty states, confirmed transfer, connect wallet, load errors | Drawn in code for Gasless | Ours | (above) | float, rise, dash, success rings |
| `Sticker` (`name=...`) | Celebration and playful states (Volt identity) | Lottie player, see the sticker files below | see files | player 46.5 KB (`lottie` chunk, lazy) + file | plays N times, rests on the `rest` frame |

## Sticker files (`src/shared/ui/illustrations/stickers/`)

| File | Emoji | Source | Licence | Raw / gz |
|---|---|---|---|---|
| `party-popper.json` | U+1F389 | Noto Animated Emoji, Google: `https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/lottie.json` | CC BY 4.0 (attribution: "Noto Animated Emoji by Google, CC BY 4.0") | 67.9 KB / 12.3 KB |
| `seedling.json` | U+1F331 | Noto Animated Emoji, `.../1f331/lottie.json` | CC BY 4.0 | 53.1 KB / 10.2 KB |
| `electric-plug.json` | U+1F50C | Noto Animated Emoji, `.../1f50c/lottie.json` | CC BY 4.0 | 16.0 KB / 2.5 KB |
| `grimacing.json` | U+1F62C | Noto Animated Emoji, `.../1f62c/lottie.json` | CC BY 4.0 | 60.3 KB / 5.1 KB |

Licence source: <https://googlefonts.github.io/noto-emoji-files/?view=docs> ("Animated Noto Emoji is licensed under CC BY 4.0"). Downloaded 2026-12-04, unmodified.

## Libraries, fonts, icons

| Asset | Used for | Licence | Notes |
|---|---|---|---|
| `lottie-web` 5.13 (light SVG build) | `Sticker` player | MIT | 168 KB min / 46.5 KB gz, own chunk, loaded on first sticker |
| Fluid Functionalism (vendored in `src/shared/fluid`, 2026-12-04) | Tabs, InputCopy, Switch, Badge, Button | MIT, (c) 2026 Micka Touillaud, github.com/mickadesign/fluid-functionalism | Base UI flavour, patched for Tailwind 3 + React 18 types |
| `@base-ui/react` 1.9 | FF primitives | MIT | |
| `@untitledui/icons` 0.0.23 (free set) | FF icon slots, showcase icons | MIT | |
| Inter Variable (`@fontsource-variable/inter`, opsz + wght) | FF controls, Weightless display | SIL OFL 1.1 | latin 72.9 KB + cyrillic 29.6 KB woff2, loaded per unicode-range |
| Unbounded Variable (`@fontsource-variable/unbounded`) | Volt display face | SIL OFL 1.1 | latin 50.9 KB + cyrillic 31.4 KB woff2 |
| `canvas-confetti` | Volt celebration | ISC | already in the app |
| `@number-flow/react` | Animated amounts | MIT | already in the app |

## Candidate sources (not used yet)

| Source | Licence | Cost | Fit |
|---|---|---|---|
| Microsoft Fluent Emoji 3D/flat (github.com/microsoft/fluentui-emoji) | MIT | free | Good static 3D objects (coins, shield, plug). The animated Fluent set seen online is not openly licensed: do not use |
| 3dicons.co (Vijay Verma) | CC0 | free | 3D objects; style clashes with our flat-vector stickers, use for web /pay hero only |
| LottieFiles free animations | Lottie Simple License (free, commercial OK, no resale as-is); check each file | free / paid packs | Quality varies; prefer commissioned |
| unDraw | unDraw licence (free, no attribution, no redistribution as a pack) | free | Flat-people scenes, off-brand for a wallet |
| Open Peeps, Humaaans (Pablo Stanley) | CC0 | free | Hand-drawn people; only for web marketing |
| Storyset (Freepik) | free with attribution, premium without | free / paid | Generic look; avoid |
| Rive (rive.app) | runtime MIT; editor free tier / paid | free-$ | Interactive mascot later (eyes follow the keypad); WASM runtime cost |
| Commissioned or AI-generated set | ours (check the tool's terms: Midjourney/Recraft paid tiers grant commercial use) | $ | Final custom sticker set: one style prompt, vectorise (Recraft SVG) or animate in Lottie/TGS |
