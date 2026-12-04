# Gasless visual assets

Every illustration that ships in the app (or in the `/__visual` dev gallery), where it
comes from and under which licence. Spec: [011-visual-direction](../specs/011-visual-direction.md).

**Owner decision 2026-12-04: illustrations are Telegram animated emoji only.**
No home-made renders, no code-drawn art (coins, phone mockups, shields, mascots).
This replaces the earlier Fluent Emoji Animated set and the earlier rule "never use
Telegram's own animated emoji".

Rules:

- Source: Telegram animated emoji via the SpaceUI CDN
  (`https://cdn.spaceui.one/common/emoji/telegram/anim/<codepoint>.webp`, 512 px animated WebP),
  found through https://www.spaceui.one/tools/emoji (repo `usespaceui/emoji`). Each file was
  downloaded once, re-encoded and committed to `public/stickers/tg/`.
- Production builds drop `dist/stickers/` until a screen uses a sticker
  (`drop-unwired-stickers` in `vite.config.ts`); the image optimizer skips `.webp`, because it
  keeps only the first frame of an animated WebP.
- Self-host only. The app never loads the SpaceUI CDN (or any other CDN) at runtime.
- No other sticker packs, and no Walt / Telegram Wallet artwork or mascots.
- Rendering: the sticker sits alone on the plain Telegram background (no card, tile or backdrop), centred, 120 pt (160 pt on hero moments), in the image slot (`children`) of a TGUI `Placeholder`. It plays once, then loops gently (rests 2.5 s on the first frame between plays). Under `prefers-reduced-motion` it shows the first frame only.
- Add a row here in the same commit as a new sticker.

## Licence and risk

Source line: **Telegram animated emoji via SpaceUI CDN; artwork © Telegram; used inside a
Telegram Mini App by owner decision (2026-12-04).**

- The artwork belongs to Telegram. It has no public licence that grants reuse.
- SpaceUI's repo is MIT and its README says "free for personal and commercial projects",
  but it says nothing about who owns the emoji artwork and cannot grant rights to
  Telegram's art. We treat the MIT as covering SpaceUI's code only.
- So we have no licence for these files. The owner accepts this risk because the app runs
  only inside Telegram, where users see the same emoji every day.
- Risks: Telegram (or a platform reviewer) can ask us to remove them; Mini App review or a
  featured-app listing can object to reused Telegram artwork; the files must not be used
  outside the Mini App (web `/send`, `/pay`, landing pages, store screenshots, ads).
- Exit plan: screens pick stickers by moment (`STICKER_FOR`), so a takedown means replacing
  the 14 stickers and `sticker-registry.ts` only. The previous MIT set (Microsoft Fluent Emoji
  Animated) is in git history on `proto/visual` (`668dbd0`) as the fallback.
- No credit line in the UI is needed for licence reasons. The dev gallery shows
  "Stickers: Telegram animated emoji (artwork © Telegram)."

## Stickers (`public/stickers/tg/`)

Import `Sticker` and `STICKER_FOR` from `@/shared/ui/illustrations`; screens pick by moment
(`<Sticker name={STICKER_FOR.passcode} />`), so a file can change without touching screens.
Every file is `<name>.webp` (animation) plus `<name>.poster.webp` (first frame, still).
All sources are 512 px, about 15 fps (66 ms frames); 27-45 frames.

| Moment | Name | Emoji | Asked for | Source file (CDN) | Size | Animation + first frame (bytes) | One play (ms) |
|---|---|---|---|---|---|---|---|
| Welcome (hero, 160 pt) | `money-with-wings` | U+1F4B8 💸 | 💸 or 🚀 | `1f4b8.webp` | 320 px | 284,916 + 9,586 | 2970 |
| Passcode intro | `locked-with-key` | U+1F510 🔐 | 🔐 | `1f510.webp` | 240 px | 205,780 + 7,124 | 2970 |
| Passcode | `see-no-evil` | U+1F648 🙈 | 🙈 | `1f648.webp` | 240 px | 249,888 + 8,408 | 2970 |
| Face ID | `sunglasses` | U+1F60E 😎 | 😎 or 🔑 | `1f60e.webp` | 240 px | 247,302 + 7,608 | 2970 |
| Add to Home Screen (hero, 160 pt) | `mobile-arrow` | U+1F4F2 📲 | 📲 | `1f4f2.webp` | 320 px | 209,902 + 7,358 | 2970 |
| Success | `party-popper` | U+1F389 🎉 | 🎉 | `1f389.webp` | 240 px | 247,252 + 7,420 | 2970 |
| Sent | `check-mark` | U+2705 ✅ | ✅ | `2705.webp` | 240 px | 90,442 + 4,438 | 2970 |
| Error (load or network only) | `thinking-face` | U+1F914 🤔 | 🤔 | `1f914.webp` | 240 px | 227,326 + 7,432 | 2970 |
| Empty | `inbox-tray` | U+1F4E5 📥 | 📭 (not available) | `1f4e5.webp` | 240 px | 152,260 + 4,806 | 2970 |
| Connect a wallet | `handshake` | U+1F91D 🤝 | 🔗 (not available) | `1f91d.webp` | 240 px | 187,648 + 6,306 | 2970 |
| Rewards | `trophy` | U+1F3C6 🏆 | 🎁 (not available) | `1f3c6.webp` | 240 px | 215,744 + 8,744 | 2970 |
| Payroll | `briefcase` | U+1F4BC 💼 | 💼 | `1f4bc.webp` | 240 px | 162,502 + 4,916 | 2970 |
| Request | `palm-up` | U+1FAF4 🫴 | 🫴 | `1faf4.webp` | 240 px | 80,454 + 5,168 | 1885 |
| Gift / check link | `love-letter` | U+1F48C 💌 | 💌 or 🧧 (🧧 not available) | `1f48c.webp` | 240 px | 59,566 + 2,772 | 2970 |

Totals: animations 2,620,982 bytes, first frames 92,086 bytes. Each animation is fetched
only when its sticker is on screen, once per session. One file is over the 250 KB aim:
`money-with-wings` (hero, 320 px, already at quality 38); `see-no-evil` (249,888) is at the limit.

Checked and not on the CDN (HTTP 404): 📭 1f4ed, 📪 1f4ea, 📬 1f4ec, 🔗 1f517, 🎁 1f381,
🧧 1f9e7, 📦 1f4e6 (also as `-fe0f`). 🎟 exists only as `1f39f-fe0f.webp`. Downloaded as alternatives, not used: 🚀 1f680, 🔑 1f511,
👀 1f440, 💰 1f4b0, 🎈 1f388, 🙏 1f64f.

Conversion (Pillow 11 with libwebp), reproducible:

```python
im = Image.open('1f648.webp')  # 512 px source
frames = [im.seek(i) or im.convert('RGBA').resize((S, S), Image.LANCZOS) for i in range(im.n_frames)]
durations = [...]  # each source frame's im.info['duration'], kept as is
frames[0].save('see-no-evil.webp', save_all=True, append_images=frames[1:], duration=durations,
               loop=0, quality=Q, alpha_quality=A, method=6, minimize_size=True)
frames[0].save('see-no-evil.poster.webp', quality=82, alpha_quality=80, method=6)
```

- `S` = 240 (320 for hero). `Q`/`A` = 70/40 for 240 px; `money-with-wings` 38/25,
  `mobile-arrow` 62/35, `party-popper` 52/30. Lossy alpha keeps the files small.
- First frames of `money-with-wings` and `party-popper` use quality 65/60 to stay under 10 KB.
- After a re-encode, update `ms` (sum of frame durations) in `sticker-registry.ts`.

## Libraries

| Asset | Used for | Licence |
|---|---|---|
| Telegram UI (`@telegram-apps/telegram-ui`) | `Placeholder` around stickers | MIT |
| `motion` | 160 ms fade-in | MIT |

No Lottie runtime, no web fonts, no new dependencies.

## Removed

The Microsoft Fluent Emoji Animated set (`668dbd0`, MIT; kept in history as the fallback),
code-drawn art (WelcomeCoins, VaultShield, BiometryScan, HomeScreenMockup, StateArt,
GaslessMark, HeroSurface), the Fluent 3D stills, the Noto stickers with lottie-web, the
Zip mascot, the Volt and Weightless identities, Inter and Unbounded, vendored Fluid
Functionalism. They stay in git history on `proto/visual` (`f315901`, `2fd94fe`).
