# 011: Visual direction: Telegram-native, Telegram animated stickers
Status: draft. Sticker set awaiting owner approval; screens not wired yet. Prototype on branch `proto/visual`, dev route `/__visual`.
Backlog: owner requests 2026-12-04 (Walt-style art, onboarding like Walt, Fluid Functionalism review).
Repos: gaslesswallet
Builds on: [005 design system](005-design-system.md) (TGUI, tokens on Telegram themeParams, system fonts, motion rules)

## Decisions (owner, 2026-12-04)
1. Keep the Telegram look "with Walt stuff": themeParams colours only, the system font, TGUI components, Walt timing (160 ms crossfade, calm springs; the only bounce is the success check).
2. **Illustrations: Telegram animated emoji only**, self-hosted copies taken once from the SpaceUI CDN. No home-made renders and no code-drawn art. Rejected on the way: the Volt and Weightless identities with the Zip mascot, code-drawn coins, shield, phone and orbs, Blender 3D renders, and Microsoft Fluent Emoji Animated (MIT; kept in history as the fallback).
3. Licence risk accepted by the owner: the artwork is © Telegram and we hold no licence (SpaceUI's MIT covers its code only). Use the stickers inside the Mini App only, never on the web pages, store listings or ads. Details: [ASSETS.md](../design/ASSETS.md#licence-and-risk).

## Sticker set
`src/shared/ui/illustrations/`:
- `Sticker`: the player.
- `sticker-registry.ts`: the files, plus `STICKER_FOR` (moment to sticker).
- Files: `public/stickers/tg/`, animated WebP 240 px (320 px hero) plus a first-frame still.

The full table (moment, emoji, source, bytes, duration) is in [ASSETS.md](../design/ASSETS.md).

| Moment | Sticker | Moment | Sticker |
|---|---|---|---|
| Welcome (hero) | 💸 money with wings | Error | 🤔 thinking face |
| Passcode intro | 🔐 locked with key | Empty | 📥 inbox tray |
| Passcode | 🙈 see-no-evil | Connect | 🤝 handshake |
| Face ID | 😎 sunglasses | Rewards | 🏆 trophy |
| Add to Home (hero) | 📲 mobile with arrow | Payroll | 💼 briefcase |
| Success | 🎉 party popper | Request | 🫴 palm up |
| Sent | ✅ check mark | Gift / check link | 💌 love letter |

The CDN has no animated 📭, 🔗, 🎁 or 🧧; 📥, 🤝, 🏆 and 💌 replace them and need owner approval.

### Rendering rule
- The sticker sits alone on the plain background: no card, tile or backdrop. It is centred, 120 pt (`STICKER_SIZE.default`), or 160 pt on hero moments (`STICKER_SIZE.hero`).
- It goes in the image slot of a TGUI `Placeholder` (`children`; `header` is the title text).
- It plays once, then loops gently: it rests 2.5 s on the first frame between plays (`loop="gentle"`, the default). `loop="once"` stops after the first play.
- It is decorative (`aria-hidden`); the screen's text carries the meaning.
- Never on money-at-risk states (send failed, outcome unknown). Those keep the plain ErrorState from 002.

### Player behaviour and performance
- The first frame (under 10 KB) shows at once.
- The animation (60-285 KB, one fetch per session) downloads only when the sticker is on screen, the Mini App is visible and motion is allowed.
- Each play restarts with a fresh object URL. The still returns `ms` after the animation is decoded.
- Off screen or hidden, it goes back to the still. Under `prefers-reduced-motion` (watched live), it shows the still only.
- No Lottie runtime and no new dependencies.
- Budget: at most one sticker per screen.
- The files are in `public/`, so Vite never inlines them as base64. Paths use `import.meta.env.BASE_URL`.
- `vite.config.ts`: the image optimizer skips `.webp` (it keeps only the first frame of an animated WebP), and `drop-unwired-stickers` removes `dist/stickers/` from production builds. Remove that plugin when the first screen uses a sticker.

## Fluid Functionalism: verdict
FF:
- is MIT, installed from a shadcn registry, and needs Tailwind v4, Inter and `@base-ui/react`;
- has mouse-only hover and 13 px desktop density.

Next to TGUI, none of its pieces look Telegram-native, so it is not used in the Mini App. It stays a candidate for the web `/send` and `/pay` pages.

## Out of scope
Wiring the stickers into screens (after owner approval), production screens, money logic, the logo.

## Verification
- `npx vite --mode browser --port <free port>`, open `https://localhost:<port>/__visual` (sticker gallery), switch OS light/dark and reduced motion.
- `npx tsc -p tsconfig.app.json --noEmit`; eslint clean on the changed files.
