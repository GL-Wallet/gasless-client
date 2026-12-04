# Keep list: good solutions that must never be lost (owner, 2026-12-04)

The owner said: "in some variants you have cool animation when I open the token page, but now nothing; it feels like you monkey-patch everything and lose good solutions without reason."

Rule: a rebuild or merge may restyle a screen, but it must KEEP every item below working. Removing one needs a written reason in the PR plus owner approval. Each item has an e2e guard (`e2e/keep/*.spec.ts`) that fails when it disappears.

## Motion
| # | Solution | Where it came from | Guard |
|---|---|---|---|
| M1 | **Token icon morph Home → asset page**: `view-transition-name: coin-<token>` on the Home row avatar and the asset-detail hero icon, and navigation through `navigateForward()` (`startViewTransition`). Fallback when the API is missing: a motion `layoutId` shared element, so it still animates in Firefox and older WebViews. | proto/design-system 764eddc, shared/lib/motion.ts | e2e: both elements carry the same transition name; navigation calls startViewTransition (or the layoutId fallback renders) |
| M2 | Page transitions: forward slide or crossfade (160–250 ms, EASE_IOS), back reversed; `navigateForward` / `navigateBack` used for EVERY route change in the app (no bare `navigate()` in screens) | motion.ts | lint/grep guard: no `useNavigate()` calls in src/pages or src/widgets except through motion helpers |
| M3 | Balance and amounts roll with NumberFlow (Home balance, asset amount, send amount) | proto/design-system | e2e: the number-flow element exists on Home |
| M4 | Sheets open with the TGUI Modal spring; the hubs (Send/Receive) slide up | feat/tgui | visual |
| M5 | ~~List stagger on first paint of the history and asset rows~~ **Dropped** (owner 2026-12-04: "reads as a jump"): Home asset rows and history rows render in place; `listStagger` (checks, batch) fades without a rise | motion.ts | e2e/keep/stability.spec.ts (M12b) |
| M6 | Success check pop (spring scale 0.6 → 1) on the result, only after on-chain confirmation | sprint1, result page | e2e on the outcome scenario |
| M7 | Skeleton → content crossfade, no layout jump (CLS < 0.1) | feat/tgui | ui:score CLS deduction |
| M8 | Seed: blurred until "Tap to reveal" (Spoiler), never in the DOM before reveal | onboarding | unit plus e2e |
| M9 | Haptics: impact on keypad taps and primary buttons, notification on success/error | tma wrappers | unit |
| M10 | Stickers play once, rest, replay; still frame under reduced motion | proto/visual | unit |
| M11 | Owner decision 2026-12-04: animations always on; the OS reduce-motion setting is ignored (also reduce-transparency / more-contrast: the glass stays glass). `prefersReducedMotion()` / `useReducedMotion()` (shared/lib/motion.ts) return false, MotionConfig reducedMotion="never". Glass falls back to solid (still rounded) only without backdrop-filter or on Telegram Android performance class LOW (`html[data-perf]`) | motion.ts, glass.css, index.html (data-perf) | e2e keep/motion M11 (reducedMotion: 'reduce' + reduced transparency emulated: glass and motion on) |
| M12 | **Money arrived**: a new incoming transfer while Home is visible plays the shared `CoinRain` (≤ 1.2 s, 14 coins, transforms only, click-through), the success haptic and the new row's slide-in plus green fade; once per tx id (sessionStorage). Home polls every 20 s while visible; dev panel "Simulate incoming 50 USDT" triggers it. Receive reuses `CoinRain` on deposit | ui/delight (shared/ui/coin-rain.tsx, wallet-home/arrived.ts) | e2e/delight.spec.ts + unit arrived.test.ts |
| M13 | **Pull to refresh** on Home: 64 pt threshold, the money-bag sticker while pulling, a drop-in sticker while refreshing, impact haptic; mouse drag works on desktop | ui/delight HomePage | e2e/delight.spec.ts (Chromium) |
| M12b | **Pages open without the content jumping** (owner, iPhone 2026-12-04: "the content jumps a little when I open Settings", "the header blinks on the token page"): the stack slide and the tab crossfade are the only page motion. No section rise (`.walt-stagger`), no head fade on the asset page, no profile rise on More; skeletons have the exact height of what replaces them (the Rewards tiles, the friends list with its dividers); history and asset rows render in place (M5 dropped). With a 300-800 ms API, every visible element keeps its place from its first frame until 1 s after the tap (≤ 0.5 px after the slide, ≤ 2 px during it) | perf (docs/perf) | e2e/keep/stability.spec.ts on Activity (first visit), Rewards, More, Language, the asset page and Receive |

## UX and logic
| # | Solution | Guard |
|---|---|---|
| U1 | "Updating" label over the cached balance (no blank number after the first launch) | e2e |
| U2 | Outcome unknown → "may already be sent, check history" (never "Failed") | e2e scenario outcome-unknown |
| U3 | Fee shown before Confirm; TRX MAX keeps the fee reserve | unit |
| U4 | Amount paste "1,000" is refused, not read as 1; Sign re-checks the live balance | unit (ui/send d8a5fe2) |
| U5 | Analytics are lazy: the app renders when blockers block analytics | e2e (dx smoke) |
| U6 | MainButton relabel guard of 400 ms (no ignored Sign tap) | unit |
| U7 | Wallet picker = balance label, always (owner 2026-12-04) | e2e |
| U8 | Address copy toast, QR toggle on Receive | e2e |
| U9 | **Smart paste** on the Send recipient step: a quiet clipboard read (TMA, else the browser only when already granted, 1.5 s cap); a checksum-valid address that is not ours shows the glass "Paste T…" chip | e2e/delight.spec.ts + unit delight.test.ts |
| U10 | **Amount chips** "10 · 50 · 100 · Max" above the keypad on Send and Exchange; presets over the Max are hidden; Max is the screen's own Max (U3 reserve) | e2e + unit amount-chips.test.ts |
| U11 | **"You saved"** under a confirmed USDT send with a known fee; the typical fee is the named constant `TYPICAL_USDT_TRANSFER_FEE_TRX = 13` (conservative) | e2e + unit delight.test.ts |
| U12 | **Long-press a history row** (Home, Activity, asset page): 450 ms, cancelled by an 8 px move; sheet with Copy hash, Send again (outgoing), Share receipt, Tronscan; a tap still opens the details | e2e/delight.spec.ts |
| U13 | **Back everywhere**: every screen shows Telegram's BackButton except the roots (Wallet/Activity/Rewards/More tabs, /passcode-startup, the first-run welcome, the no-wallet chooser); Back returns where the user came from (in-app nav stack in shared/lib/nav-stack.ts, never `history.length`), a synthetic parent on deep links, Home from flow ends, the sheet re-opened when a sheet opened the page. Back on passcode setup/request cancels authenticate() (AuthCancelledError, nothing stored) | e2e/keep/back.spec.ts + unit nav-stack.test.ts, cancel-auth.test.ts |

## Process
- Before any rebuild, read this file. After it, run `npm run test:e2e` (including `e2e/keep`) and record a flow video. The judge compares the motion with the previous video.
- When someone finds a new good solution, ADD it here in the same PR.
