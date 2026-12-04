# Gasless visual assets

Every illustration, animation, font and icon set that ships in the app (or in the
`/__visual` dev showcase), where it comes from and under which licence.
Spec: [011-visual-direction](../specs/011-visual-direction.md) (Telegram-native direction).

Rules:

- Never copy Walt / Telegram Wallet artwork, mascots, stickers, logo or name. They are references for patterns only (`docs/design/references/walt/README.md`).
- Never use Telegram's own animated emoji or third-party sticker packs: Telegram or the pack author owns them. Our stickers are Microsoft Fluent Emoji (MIT), which only look like the same genre.
- No official Tether, TRON, TON or Telegram logos in illustrations. The coins use generic glyphs ($, a bolt, an arrow). If we ever show real token logos (token lists), follow each brand kit and keep them unaltered.
- Colours come from Telegram themeParams only (`--ds-*` in `tokens.css`). No brand palette.
- Add a row here in the same commit as the asset.

## Components (stable names)

Import from `@/shared/ui/illustrations`. The art behind a name can change without touching screens.

| Component | Where it goes | Renders | Licence | Size | Motion |
|---|---|---|---|---|---|
| `HeroSurface` | Full-bleed hero screens only: onboarding 1 (welcome), 5 (add to home) | The Telegram-blue gradient from `button_color` (`.tg-hero`), white text | Ours | CSS | none |
| `WelcomeCoins` | Onboarding 1, on `HeroSurface` | Glossy glass-blue coins drawn in code, generic glyphs ($, bolt, arrow), lens sparkles | Ours | ~2 KB code | slow CSS 3D sway; paused off screen; still under reduced motion |
| `VaultShield` | Onboarding 2, passcode intro | Sticker `locked` | MIT (Fluent) | 2.1 KB | fade in 160 ms, gentle float |
| `Sticker name="see-no-evil"` (`STICKER_FOR.passcodeEntry`) | Onboarding 3, passcode keypad | Animated monkey covering its eyes | MIT (Fluent) | 3 KB poster + 158 KB animation | loops while on screen |
| `BiometryScan` (`kind="face"\|"finger"`) | Onboarding 4, biometry opt-in | Thin accent-colour Face ID / fingerprint glyph, drawn in code | Ours | ~1 KB code | brackets close in (calm spring), one scan sweep, check badge pops |
| `HomeScreenMockup` | Onboarding 5, on `HeroSurface` | Generic phone cropped at the top, abstract tiles, our icon in the dock | Ours | ~1 KB code | icon pulses softly |
| `GaslessMark` (`variant="icon"\|"glyph"`) | Proposed app icon and mark | button_color squircle, white G-arrow (proposal, not final) | Ours | <1 KB | none |
| `StateArt scene="empty"` | Empty home | Sticker `mailbox` | MIT (Fluent) | 1.9 KB | fade in, float |
| `StateArt scene="success"` | First USDT received, celebrations | Sticker `party-popper` (animated) | MIT (Fluent) | 5 KB poster + 170 KB animation | plays once |
| `StateArt scene="connect"` | Connect a TRON wallet | Sticker `link` | MIT (Fluent) | 3.5 KB | fade in, float |
| `StateArt scene="error"` | Load or network errors only | Sticker `thinking-face` (animated) | MIT (Fluent) | 4 KB poster + 215 KB animation | plays once |
| `Sticker name="check-mark" entrance="pop"` (`STICKER_FOR.successCheck`) | Transfer sent | Fluent 3D check mark | MIT (Fluent) | 1.9 KB | the success pop: the one bouncy spring |
| `Sticker name="warning"\|"shield"\|"electric-plug"` | Spares: warnings, security, connect alternative | Fluent 3D | MIT (Fluent) | 1.5-2.5 KB each | fade in, float |

Motion tokens: `CALM_SPRING` (no overshoot) for every move, `POP_SPRING` only for the success check; screen and state changes crossfade in 160 ms.

## Sticker files (`src/shared/ui/illustrations/stickers/`)

All from Microsoft Fluent Emoji, MIT, (c) Microsoft Corporation. Licence text with both
source repos in `stickers/LICENSE`. Downloaded 2026-12-04, converted (resized, re-encoded), not otherwise changed.

| File | Emoji | Source file | Bytes |
|---|---|---|---|
| `see-no-evil.webp` + `.poster.webp` | U+1F648 | `microsoft/fluentui-emoji-animated`: `assets/See-no-evil monkey/animated/see-no-evil_monkey_animated.png` (APNG 256 px, 3.0 MB) | 158,310 + 3,010 |
| `party-popper.webp` + `.poster.webp` | U+1F389 | `fluentui-emoji-animated`: `assets/Party popper/animated/party_popper_animated.png` (1.6 MB) | 170,210 + 5,302 |
| `thinking-face.webp` + `.poster.webp` | U+1F914 | `fluentui-emoji-animated`: `assets/Thinking face/animated/thinking_face_animated.png` (3.0 MB) | 214,810 + 3,908 |
| `locked.webp` | U+1F512 | `microsoft/fluentui-emoji`: `assets/Locked/3D/locked_3d.png` | 2,106 |
| `check-mark.webp` | U+2705 | `fluentui-emoji`: `assets/Check mark button/3D/check_mark_button_3d.png` | 1,888 |
| `mailbox.webp` | U+1F4ED | `fluentui-emoji`: `assets/Open mailbox with lowered flag/3D/...png` | 1,858 |
| `link.webp` | U+1F517 | `fluentui-emoji`: `assets/Link/3D/link_3d.png` | 3,462 |
| `warning.webp` | U+26A0 | `fluentui-emoji`: `assets/Warning/3D/warning_3d.png` | 2,262 |
| `shield.webp` | U+1F6E1 | `fluentui-emoji`: `assets/Shield/3D/shield_3d.png` | 2,492 |
| `electric-plug.webp` | U+1F50C | `fluentui-emoji`: `assets/Electric plug/3D/electric_plug_3d.png` | 1,456 |

Licences checked 2026-12-04: both repos' GitHub licence field is MIT and their `LICENSE` is the MIT text. (The earlier note in this file that the animated Fluent set is "not openly licensed" was wrong: `microsoft/fluentui-emoji-animated` is MIT. Third-party re-packs such as `Tarikul-Islam-Anik/Animated-Fluent-Emojis` have no clear licence: take files from Microsoft's repos only.) MIT needs the copyright and licence notice kept with the files, which `stickers/LICENSE` does; no in-app credit is required, the showcase credits them anyway.

Conversion (ffmpeg + libwebp, reproducible):

- Animated: `ffmpeg -i in.png -vf "fps=20,scale=160:160:flags=lanczos" f/%03d.png`, then each frame `cwebp -q 55 -alpha_q 30 -m 6 -sharp_yuv`, then `webpmux -frame f.webp +50+0+0+0-b ... -loop 0`. Lossy alpha is what makes them small (img2webp keeps alpha lossless: 230 KB+). Poster: frame 0, `cwebp -q 70 -alpha_q 60`.
- Still: `cwebp -q 78 -alpha_q 70 -m 6 -resize 192 192`.
- Durations in `sticker-registry.ts` (`ms` = frames x 50 ms) must match after a re-encode.

Animated stickers are raster: ~160-215 KB each, against ~5-12 KB gz for an equivalent Lottie. They are only fetched when shown (poster first), at most one per screen, and cached. If the budget matters more than the Fluent look, Noto Animated Emoji (CC BY 4.0, Lottie) is the lighter fallback; it needs an in-app credit and brings back lottie-web (46.5 KB gz).

## Libraries, fonts, icons

| Asset | Used for | Licence | Notes |
|---|---|---|---|
| Telegram UI (`@telegram-apps/telegram-ui`, in use) | Buttons, Cells, Sections, Placeholder, SegmentedControl, Switch | MIT | `mode="white"` sets no text colour: on `HeroSurface` give it one (see the showcase `HERO_CTA`) |
| System font (SF Pro / Roboto via `-apple-system, ... Roboto`) | All text | platform | No web fonts. Inter and Unbounded removed with Volt/Weightless |
| Lucide (`lucide-react`, in use) | Action and cell icons | ISC | Untitled UI icons are not MIT (their LICENSE forbids redistribution): do not use without a licence check |
| `@number-flow/react` (in use) | Animated amounts | MIT | |
| `motion` (in use) | Springs, crossfades | MIT | |

Removed in the Telegram-native pass: vendored Fluid Functionalism and `@base-ui/react` (not Telegram-native on phones, see spec 011), `lottie-web`, Noto stickers, `@fontsource-variable/inter`, `@fontsource-variable/unbounded`, the Zip mascot, the Volt and Weightless identities. They stay in git history (branch `proto/visual`, commit `f315901`).

## Candidate sources (not used)

| Source | Licence | Fit |
|---|---|---|
| Noto Animated Emoji (Google) | CC BY 4.0, credit required | Lighter Lottie fallback for the animated stickers |
| More Fluent Emoji Animated (746 animated, e.g. Rocket, Hundred points, Glowing star, Face exhaling) | MIT | Extra moments; Locked, Mailbox, Link, Check mark and Warning have no animated version, so those stay 3D stills |
| 3dicons.co | CC0 | Static 3D objects for the web /pay pages |
| LottieFiles free animations | Lottie Simple License, per file | Quality varies |
| Rive | runtime MIT | Interactive art later; WASM runtime cost |
| Commissioned or AI-generated set | ours (check the tool's terms) | A custom Gasless sticker pack for the app and the bot chat |
