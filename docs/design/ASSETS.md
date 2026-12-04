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
  the 23 stickers and `sticker-registry.ts` only. The previous MIT set (Microsoft Fluent Emoji
  Animated) is in git history on `proto/visual` (`668dbd0`) as the fallback.
- No credit line in the UI is needed for licence reasons. The dev gallery shows
  "Stickers: Telegram animated emoji (artwork © Telegram)."

## Stickers (`public/stickers/tg/`)

Import `Sticker` and `STICKER_FOR` from `@/shared/ui/illustrations`. Screens pick by moment
(`<Sticker name={STICKER_FOR.sent} />`), so a file can change without touching screens.
Which moment uses which sticker, and why: [STICKERS.md](STICKERS.md).
Every file is `<name>.webp` (the animation) plus `<name>.poster.webp` (the first frame, still).
All sources are 512 px and play at about 15 fps (65-66 ms frames, some held longer), with 27-45 frames.
All files are 240 px. Hero moments (160 pt) show them scaled up 1.33x on 2x screens.

| Name | Emoji | Source file (CDN) | Used by | Animation + first frame (bytes) | One play (ms) |
|---|---|---|---|---|---|
| `money-with-wings` | U+1F4B8 💸 Money With Wings | `1f4b8.webp` | `sendAmount`, `sending` | 241,620 + 6,920 | 2970 |
| `key` | U+1F511 🔑 Key | `1f511.webp` | `createOrImport`, `import` | 171,812 + 7,370 | 2600 |
| `locked-with-key` | U+1F510 🔐 Closed Lock With Key | `1f510.webp` | `passcodeIntro`, `faceId`, `securityTip` | 205,780 + 7,124 | 2970 |
| `see-no-evil` | U+1F648 🙈 See-No-Evil Monkey | `1f648.webp` | `passcode` | 249,888 + 8,408 | 2970 |
| `thinking-face` | U+1F914 🤔 Thinking Face | `1f914.webp` | `passcodeWrong`, `networkError`, `genericError` | 227,326 + 7,432 | 2970 |
| `shushing-face` | U+1F92B 🤫 Face With Finger Covering Closed Lips | `1f92b.webp` | `seedIntro`, `seedReveal` | 235,286 + 7,310 | 2970 |
| `mobile-arrow` | U+1F4F2 📲 Mobile Phone With Rightwards Arrow At Left | `1f4f2.webp` | `addToHome` | 170,924 + 5,894 | 2970 |
| `party-popper` | U+1F389 🎉 Party Popper | `1f389.webp` | `sent`, `exchangeDone`, `payrollDone`, `requestPaid`, `rewardEarned` | 247,252 + 7,420 | 2970 |
| `confused-face` | U+1F615 😕 Confused Face | `1f615.webp` | `insufficientFunds`, `sendFailed` | 193,656 + 6,288 | 2970 |
| `high-voltage` | U+26A1 ⚡ High Voltage Sign | `26a1.webp` | `noTrxFee` | 216,834 + 5,286 | 2970 |
| `hourglass` | U+23F3 ⏳ Hourglass With Flowing Sand | `23f3.webp` | `outcomeUnknown`, `exchangeInProgress` | 186,310 + 9,726 | 2970 |
| `eyes` | U+1F440 👀 Eyes | `1f440.webp` | `depositWaiting` | 190,644 + 7,344 | 2970 |
| `money-bag` | U+1F4B0 💰 Money Bag | `1f4b0.webp` | `depositReceived` | 238,682 + 6,384 | 2970 |
| `inbox-tray` | U+1F4E5 📥 Inbox Tray | `1f4e5.webp` | `checkExpired`, `notificationsOptIn` | 152,260 + 4,806 | 2970 |
| `love-letter` | U+1F48C 💌 Love Letter | `1f48c.webp` | `inviteFriends`, `checkCreate` | 59,566 + 2,772 | 2970 |
| `briefcase` | U+1F4BC 💼 Briefcase | `1f4bc.webp` | `payrollIntro` | 162,502 + 4,916 | 2970 |
| `handshake` | U+1F91D 🤝 Handshake | `1f91d.webp` | `connectWallet` | 187,648 + 6,306 | 2970 |
| `sleeping-face` | U+1F634 😴 Sleeping Face | `1f634.webp` | `offline` | 213,314 + 7,486 | 2970 |
| `toolbox` | U+1F9F0 🧰 Toolbox | `1f9f0.webp` | `maintenance` | 188,730 + 3,944 | 2970 |
| `rocket` | U+1F680 🚀 Rocket | `1f680.webp` | `welcome` | 228,472 + 6,966 | 2970 |
| `incoming-envelope` | U+1F4E8 📨 Incoming Envelope | `1f4e8.webp` | `requestCreate`, `requestReceived` | 143,722 + 6,360 | 2860 |
| `seedling` | U+1F331 🌱 Seedling | `1f331.webp` | `activityEmpty` | 89,952 + 6,506 | 1980 |
| `trophy` | U+1F3C6 🏆 Trophy | `1f3c6.webp` | `walletReady` (setup complete) | 215,744 + 8,744 | 2970 |
| `heart-with-ribbon` | U+1F49D 💝 Heart With Ribbon | `1f49d.webp` | `checkClaimed` | 240,998 + 7,198 | 2970 |

Totals: animations 4,292,622 bytes, first frames 147,406 bytes. Every animation is under
250 KB and every first frame is under 10 KB. Each animation is fetched only when its
sticker is on screen, and only once per session.

Checked and not on the CDN (HTTP 404): 🔒 1f512, 🛡 1f6e1(-fe0f), 💵 1f4b5, 📭 1f4ed, 📪 1f4ea, 📬 1f4ec, 🔗 1f517, 🎁 1f381,
🧧 1f9e7, 📦 1f4e6 (also as `-fe0f`), 🔔, 🛡 and ⛽ (not in the catalog). 🎟 exists only
as `1f39f-fe0f.webp`. The other candidates and alternates are listed in STICKERS.md. They
were downloaded for review only and are not in the repo.

Conversion (Pillow 11 with libwebp), reproducible:

```python
im = Image.open('1f648.webp')  # 512 px source
frames = [im.seek(i) or im.convert('RGBA').resize((S, S), Image.LANCZOS) for i in range(im.n_frames)]
durations = [...]  # each source frame's im.info['duration'], kept as is
frames[0].save('see-no-evil.webp', save_all=True, append_images=frames[1:], duration=durations,
               loop=0, quality=Q, alpha_quality=A, method=6, minimize_size=True)
frames[0].save('see-no-evil.poster.webp', quality=82, alpha_quality=80, method=6)
```

- `S` = 240. `Q`/`A` = 70/40, except `money-with-wings` 55/30, `party-popper` 52/30,
  `money-bag` 60/35 and `rocket` 42/25. Lossy alpha keeps the files small.
- The first frames of `money-with-wings`, `party-popper` and `rocket` use quality 65/60, and `heart-with-ribbon` 72/70, to stay under 10 KB.
- Removed 2026-12-04: `check-mark` (✅), rejected by the owner; its moments moved to the files above.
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
