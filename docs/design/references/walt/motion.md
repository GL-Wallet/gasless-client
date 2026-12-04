# Motion observed in Telegram Wallet, and our token proposal

## How it was measured
- `rec.mp4` is variable frame rate (avg 54.2 fps, nominal 57). Per-frame change was computed on all 9,311 frames (`scripts/diff.py`). Motion segments were then checked on dense filmstrips (`motion/strip-*.png`, not for the repo: some show the avatar or address).
- Sheet positions were tracked per frame (`scripts/edge.py`, `scripts/track.py`) to fit the spring.
- Accuracy: ±1 frame ≈ ±18 ms. Screen recording can drop frames during heavy transitions, so short durations are upper-bound estimates.

## 1. Transitions observed

| # | Transition | t (s) | Duration | Curve / behaviour | Notes |
|---|---|---|---|---|---|
| 1 | Mini app open (Telegram sheet up + splash) | 0.5–1.0 | ~470 ms | iOS sheet spring, then the splash crossfades to the skeleton | Telegram-owned. We control only the first paint. |
| 2 | In-app push (row/action → page) | 29.9, 31.0, 39.0, 46.4 | **140–180 ms** | **Crossfade with a slight dip** (the old page darkens 2–3 frames, the new one fades in). **No horizontal slide.** | Every push in the recording. Back is the same. |
| 3 | Back (pop) | 27.9, 40.8, 47.0 | 140–175 ms | Same crossfade | The header button morphs × ↔ ‹ in the same frames. |
| 4 | Tab switch | 8.8, 9.8, 12.0 | ~70 ms (cut) | Instant swap. Hero images fade in about 50 ms later as they load. | No slide, no crossfade worth naming. |
| 5 | Bottom sheet / modal enter (Select asset, Mind the source, Tier) | 23.9, 33.2, 126.2 | 95% at ~200 ms, settled at ~330 ms | **Critically damped spring, ω ≈ 20 rad/s, no overshoot** (tracked: 59% → 79% → 92% → 97% → 99% at +50 ms steps) | The backdrop dims over ~120 ms and starts with the sheet. |
| 6 | Sheet exit | 24.9, 35.8 | ~170 ms | Faster than enter, ease-in, the backdrop fades out with it | |
| 7 | Keypad in (on page push) | 20.4–20.7 | ~170 ms | Slides up from the bottom with ease-out; content above re-centres with it | The page underneath cross-faded first (rule 2). |
| 8 | Keypad out (sheet in) | 22.4–22.8 | ~150 ms, then the sheet starts | Sequenced: keypad down, then the sheet up | They never move together. |
| 9 | Skeleton → content | 32.4–33.0, 97.4, 104.6 | **< 35 ms swap** | Hard swap, no fade. Images/icons pop in individually as they load. | Skeletons have **no shimmer** on most screens (static grey bars). The asset page uses a grey sine-wave chart placeholder. |
| 10 | Copy toast in | 35.8–36.0 | ~175 ms | Rises and fades in from the bottom, ease-out | It stays at least 2.9 s (still visible when the user left at 38.9). Pill, full width minus 24 px, icon left. |
| 11 | Receive QR toggle (card expands) | 54.5–54.8 | ~250 ms total | The card height grows and the address slides down (~130 ms, ease-out), then the QR fades/scales in (~120 ms) | Layout animation in one container. |
| 12 | **Hide balance** (digits → particles) | 109.8 | **~180 ms** | The text fades out as particles fade in over the same box (ease-out, decay over ~10 frames). The particles then drift continuously (low-amplitude jitter). | The row amounts hide at the same moment. No layout shift: the particle box = the text box. |
| 13 | **Reveal balance** | 110.7 | ~200 ms | Reverse: the particles fade and converge, the text fades in (ease-out) | |
| 14 | ⋯ menu open | 111.4–111.7 | ~200 ms | Native morph from the ⋯ button (scale from the top-right corner + blur-to-sharp) | Telegram-owned. |
| 15 | Promo carousel page | 145.5, 146.1, 146.7 | ~300 ms (most motion in the first 150 ms) | Horizontal slide, ease-out, paging dots update at the midpoint | |
| 16 | Amount over balance | 26.9, 62.2 | 1 frame | Colour swap to red + "Insufficient funds." No shake, no haptic visible. | |
| 17 | "Review order" loading | 67.0–67.3 | — | A spinner appears **inside** the button at the right edge. The label stays. | |
| 18 | Close mini app | 169.4 | ~210 ms | The Telegram sheet drags down | Telegram-owned. |

### What stands out
1. **Their in-app navigation is fast and flat.** Every push and pop is a ~150 ms crossfade, with no slide. The page "arrives" as a skeleton in its final shape, and the data replaces it without a fade. The perceived speed comes from the skeleton, not the transition.
2. **Sheets are the only "physical" motion.** They use a critically damped spring of about 330 ms with no bounce. That is close to our `SPRING.sheet`.
3. **Sequencing beats overlap.** The keypad leaves before the sheet enters. The card grows before the QR fades in.
4. **No decoration.** There is no stagger on lists, no shimmer on most skeletons, no confetti, no bounce. The only "delight" motion is the hide-balance particles, and it has a privacy job.

## 2. The balance-hiding effect (spec for us)
- **Component:** TGUI `Spoiler` (the same Telegram particle look; we already plan it for seed words).
- **Trigger:** tap the balance block (the whole label + number, at least a 44 px target). Also an option in Settings. `haptic.selection()` on toggle.
- **Scope:** the home `BalanceHeadline`, each asset row `after` amount, and the asset detail headline + token amount. **Not** on the Send/Exchange forms or Confirm (the user needs the numbers there).
- **Timing:** hide 180 ms, reveal 200 ms, opacity crossfade text↔particles, ease-out (`EASE_IOS`). The particle drift is continuous while hidden.
- **Layout:** the box keeps the text's measured width and height (render the text with `visibility:hidden` under the spoiler, or reserve a min-width). No reflow.
- **Persistence:** `localStorage` / CloudStorage key `ui.hideBalance`. It applies before first paint (no flash of the real number).
- **Reduced motion:** no particle drift. Show a static dotted block (or `••••`) with a 0 ms swap.
- **A11y:** `aria-label="Balance hidden"`, and a button role on the tap target with `aria-pressed`.

## 3. Skeletons (spec for us)
- They mirror the final geometry: 48 px circle + 2 bars (60% / 35% width) + a right bar (20%), inside the same `Section` card. The home balance skeleton is used **only on the very first launch**. After that, show the cached balance + "Updating…".
- **Shimmer:** they use none on most screens. Proposal: keep our shimmer but slow it down and fade it (1.6 s, 8% highlight opacity) **or** go static. Recommendation: static `bg-tg-secondary-bg` bars + a 1.6 s opacity pulse (0.6 ↔ 1) only after 600 ms of waiting. That reads calmer and matches Telegram.
- Skeleton → content: a hard swap (no fade) when data arrives within 1 frame. A 120 ms opacity fade only for images.
- Chart placeholder (if we ever add a TRX chart): a grey sine-wave path.

## 4. Recommended motion tokens (vs current `motion.md` / `src/shared/lib/motion.ts`)

| Token | Current | Observed in TG Wallet | **Proposed** | Why |
|---|---|---|---|---|
| `EASE_IOS` | cubic-bezier(0.32, 0.72, 0, 1) | ease-out family | **keep** | Matches the decay curves measured. |
| `DURATION.instant` | 100 ms | 1–2 frames (colour swaps) | **keep** | |
| `DURATION.fast` | 180 ms | 150–180 ms (toasts, crossfades, spoiler) | **keep 180 ms** | It matches. |
| `DURATION.swap` (new) | — | 140–180 ms page crossfade | **160 ms** | For push/pop if we follow Wallet (see below). |
| `DURATION.base` | 320 ms | — (no slides seen) | **260 ms** | If we keep the slide push, shorten it. 320 ms reads slower than Telegram. |
| `DURATION.exit` (new) | — | sheet exit ~170 ms | **170 ms ease-in** (`[0.4, 0, 1, 1]`) | Exits faster than entrances. |
| `SPRING.sheet` | k 420, c 40, m 0.9 (ζ≈1.03, ω≈21.6) | ω≈20, ζ≈1, settle ~330 ms | **keep** (or k 400, c 40, m 1) | Measured curve matches within a frame. |
| Backdrop fade | 180 ms | ~120 ms | **120 ms linear** | The backdrop should lead, not lag. |
| `SPRING.layout` | k 380, c 36 | card expand ~130 ms + content ~120 ms | **k 500, c 45** (≈200 ms settle) | QR toggle and the fee row appearing. |
| `SPRING.press` | k 700, c 45 | — | keep | |
| `SPRING.pop` | k 500, c 22 | (no overshoot anywhere) | keep only for the result check | One deliberate bounce per flow at most. |
| `listStagger` | 30 ms/item, 8 px | **none** | **remove from default lists**; keep only for the first render of the result page details | Wallet never staggers. Stagger delays reading money rows. |
| Skeleton shimmer | 1.4 s linear | none / static | **static, or a 1.6 s opacity pulse after 600 ms** | Calmer, and the same as Telegram. |
| Toast | react-hot-toast default | in ~175 ms, at least 2.5 s visible | in 180 ms ease-out (y 16 → 0, opacity), **visible 2.5 s**, out 170 ms | |
| Spoiler hide/reveal | — | 180 / 200 ms | **180 / 200 ms** | See §2. |
| Keypad/aux panel in | — | ~170 ms ease-out | 180 ms `EASE_IOS` (if a custom keypad ships) | |

### Navigation decision (needs owner sign-off)
- **Option A (match Wallet).** Push/pop = a 160 ms crossfade (`DURATION.swap`) + skeleton in the final shape. Shared-element coin icon removed. Simplest, works without the View Transitions API (plain opacity), and identical in feel to Telegram Wallet.
- **Option B (keep ours, tighten).** The slide push stays, at 260 ms `EASE_IOS`. The old page moves −20% with no fade (cheaper on Android), and the coin shared element stays.
- **Recommendation: A for most pushes, B only for Home → Asset detail** (the shared coin icon is the one place where motion explains *where* you went). Tab/segment switch: an instant cut (0 ms), not the 180 ms crossfade.

### Sequencing rules to add
1. Never move two large surfaces at once. Exit the keyboard or keypad (150 ms) first, then enter the sheet.
2. Container first, content second: the card grows (layout spring), then the inner content fades (120 ms).
3. Exits use ~0.75× the duration of the matching entrance, with ease-in.
