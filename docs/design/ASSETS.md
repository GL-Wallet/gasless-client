# Gasless visual assets

Every illustration that ships in the app (or in the `/__visual` dev gallery), where it
comes from and under which licence. Spec: [011-visual-direction](../specs/011-visual-direction.md).

**Owner decision 2026-12-04: illustrations are Microsoft Fluent Emoji Animated only.**
No home-made renders, no code-drawn art (coins, phone mockups, shields, mascots).

Rules:

- Source: `microsoft/fluentui-emoji-animated` only. Not third-party re-packs (for example `Tarikul-Islam-Anik/Animated-Fluent-Emojis`, no clear licence) and not the npm `animated-fluent-emojis` component (it loads files from a third-party CDN). Self-host the files.
- Never Telegram's own animated emoji, other sticker packs, or Walt / Telegram Wallet artwork.
- Rendering: the sticker sits alone on the plain Telegram background (no card, tile or backdrop), centred, 120 pt (160 pt on hero moments), in the image slot (`children`) of a TGUI `Placeholder`. It plays once, then loops gently (rests 2.5 s on the first frame between plays). Under `prefers-reduced-motion` it shows the first frame only.
- Add a row here in the same commit as a new sticker.

## Licence

MIT, (c) Microsoft Corporation. Checked 2026-12-04: the GitHub licence field and the
`LICENSE` file of `microsoft/fluentui-emoji-animated` are MIT. MIT needs the copyright
and licence notice kept with the files (`src/shared/ui/illustrations/stickers/LICENSE`).
No attribution is required in the UI; we still add a credit line in About:
"Stickers: Fluent Emoji by Microsoft (MIT)".

## Stickers (`src/shared/ui/illustrations/stickers/`)

Import `Sticker` and `STICKER_FOR` from `@/shared/ui/illustrations`; screens pick by moment
(`<Sticker name={STICKER_FOR.passcode} />`), so a file can change without touching screens.
Only some of the requested emoji exist in the animated set; the substitutes are marked.

| Moment | Name | Emoji | Asked for | Source file | Animation + first frame (bytes) | One play (ms) |
|---|---|---|---|---|---|---|
| Welcome (hero, 160 pt) | `rocket` | U+1F680 Rocket | 💸 money with wings or 🚀 | `assets/Rocket/animated/rocket_animated.png` | 236,600 + 4,150 | 3050 |
| Passcode intro | `zipper-mouth` | U+1F910 Zipper-mouth face | 🔐 (not animated in Fluent) | `assets/Zipper-mouth face/animated/zipper-mouth_face_animated.png` | 348,310 + 4,912 | 3900 |
| Passcode | `see-no-evil` | U+1F648 See-no-evil monkey | 🙈 | `assets/See-no-evil monkey/animated/see-no-evil_monkey_animated.png` | 210,214 + 3,958 | 2950 |
| Face ID | `sunglasses` | U+1F60E Smiling face with sunglasses | 😎 or 👤 | `assets/Smiling face with sunglasses/animated/smiling_face_with_sunglasses_animated.png` | 275,572 + 4,930 | 3050 |
| Add to Home Screen (hero, 160 pt) | `star` | U+2B50 Star | 📲 (not animated) or ⭐ | `assets/Star/animated/star_animated.png` | 174,396 + 3,442 | 3000 |
| Success | `party-popper` | U+1F389 Party popper | 🎉 | `assets/Party popper/animated/party_popper_animated.png` | 219,654 + 6,672 | 2550 |
| Sent | `thumbs-up` | U+1F44D Thumbs up (Default) | ✅ (not animated) | `assets/Thumbs up/Default/animated/thumbs_up_animated_default.png` | 117,388 + 3,066 | 2150 |
| Error (load or network only) | `thinking-face` | U+1F914 Thinking face | 🤔 or 😕 | `assets/Thinking face/animated/thinking_face_animated.png` | 279,906 + 5,034 | 3050 |
| Empty | `eyes` | U+1F440 Eyes | 📭 (not animated) | `assets/Eyes/animated/eyes_animated.png` | 112,164 + 3,078 | 2050 |
| Connect a wallet | `handshake` | U+1F91D Handshake (Default) | 🔗 (not animated) or 🤝 | `assets/Handshake/Default/animated/handshake_animated_default.png` | 181,340 + 3,682 | 2700 |
| Rewards | `star-struck` | U+1F929 Star-struck | 🎁 (not animated) | `assets/Star-struck/animated/star-struck_animated.png` | 273,104 + 4,784 | 3000 |
| Payroll | `spiral-calendar` | U+1F5D3 Spiral calendar | 💼 (not animated) | `assets/Spiral calendar/animated/spiral_calendar_animated.png` | 147,836 + 3,626 | 1800 |
| Request | `palm-up` | U+1FAF4 Palm up hand (Default) | 🫴 or 🙏 | `assets/Palm up hand/Default/animated/palm_up_hand_animated_default.png` | 131,630 + 3,380 | 2200 |
| Gift / check link | `love-letter` | U+1F48C Love letter | 🧧 / 🎟️ (not animated) | `assets/Love letter/animated/love_letter_animated.png` | 137,110 + 2,106 | 2750 |

Total animation bytes: 2,845,224 (each fetched only when its sticker is on screen, once per session).

Not in the animated set (so not used): money with wings, locked / locked with key, key, mobile phone (with arrow), check mark (button), open mailbox, link, wrapped gift, briefcase, red envelope, ticket, money bag, coin, shield, bell, sparkles.

Conversion (ffmpeg + libwebp), reproducible:

- Animation: `ffmpeg -i in.png -vf "fps=20,scale=256:256:flags=lanczos" f/%03d.png`, each frame `cwebp -q 60 -alpha_q 40 -m 6 -sharp_yuv`, then `webpmux -frame f.webp +50+0+0+0-b ... -loop 0`. Lossy alpha keeps them at 110-350 KB (lossless alpha: 2-3x larger).
- First frame: `ffmpeg -vf "select=eq(n\,0)" -frames:v 1`, then `cwebp -q 75 -alpha_q 70 -m 6`.
- After a re-encode, update `ms` (frames x 50) in `sticker-registry.ts`.

## Libraries

| Asset | Used for | Licence |
|---|---|---|
| Telegram UI (`@telegram-apps/telegram-ui`) | `Placeholder` around stickers | MIT |
| `motion` | 160 ms fade-in | MIT |

No Lottie runtime, no web fonts, no new dependencies.

## Removed

Code-drawn art (WelcomeCoins, VaultShield, BiometryScan, HomeScreenMockup, StateArt,
GaslessMark, HeroSurface), the Fluent 3D stills, the Noto stickers with lottie-web, the
Zip mascot, the Volt and Weightless identities, Inter and Unbounded, vendored Fluid
Functionalism. They stay in git history on `proto/visual` (`f315901`, `2fd94fe`).
