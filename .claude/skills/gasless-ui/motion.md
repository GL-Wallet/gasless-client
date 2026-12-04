# Motion, haptics, BottomButton

Code: `src/shared/lib/motion.ts`, `src/shared/lib/telegram/haptics.ts`,
`src/shared/lib/telegram/bottom-buttons.ts`, `src/shared/lib/celebrate.ts`, View Transitions CSS at
the end of `src/app/_styles/globals.css`. Libraries: `motion` 14 (`motion/react`, use `m` and
`m.create`, never `motion.div`: the app runs inside `LazyMotion`), `@number-flow/react`,
`canvas-confetti` (lazy, loaded on first celebrate).

## Rules
- Animate only `transform` and `opacity`. Never width, height, top, box-shadow or filter.
- Reduced motion, exactly what happens today:
  - `motion` components: `MotionConfig reducedMotion="user"` drops transform and layout animation
    (opacity still fades) when the OS asks for reduced motion.
  - View Transitions: `navigateForward` / `navigateBack` skip them (`prefersReducedMotion()`).
  - Confetti: `celebrate()` does not load or fire it. The success haptic still fires.
  - NumberFlow: `respectMotionPreference` (default) shows the final number at once.
  - CSS animations (skeleton pulse, spinners): use `motion-safe:`.
- Motion explains a change of place or state. If removing it loses no meaning, remove it.
- Never block input during an animation. Interruptible springs only.
- Load heavy assets (Lottie, images over 50 KB, confetti) lazily, after first paint.

## Numbers
| Token | Value | Use |
|---|---|---|
| `EASE_IOS` | cubic-bezier(0.32, 0.72, 0, 1) | Page push/pop, sheet enter |
| `DURATION.instant` | 100 ms | Press feedback, toggles |
| `DURATION.swap` | 160 ms | Page push/pop crossfade (default navigation, as in Telegram Wallet) |
| `DURATION.exit` + `EASE_EXIT` | 170 ms, ease-in [0.4, 0, 1, 1] | Exits (sheets, toasts, QR collapse): about 0.75x the entrance |
| `DURATION.fast` | 180 ms | Small enter, toasts, spoiler |
| `DURATION.base` | 260 ms | The one slide push: Home to asset detail |
| `SPRING.press` | stiffness 700, damping 45 | Press-scale release (no overshoot) |
| `SPRING.pop` | stiffness 500, damping 22 | Small overshoot: result check icon |
| `SPRING.sheet` | stiffness 420, damping 40, mass 0.9 | Bottom sheets, modals |
| `SPRING.layout` | stiffness 500, damping 45 (about 200 ms) | Card expand (Receive QR), a row appearing |
| `listStagger` | 30 ms per item, y 8 px | **Result page details only.** Never on money lists (home, activity, history, settings) |
| Skeleton | static bars, opacity pulse 1 to 0.6 over 1.6 s, starting after 600 ms | Loading. No shimmer sweep |
| Backdrop | 120 ms, starts with the sheet | Sheet / Modal |
| Toast | in 180 ms, visible 2.5 s (errors 4 s), out 170 ms; bottom pill | Copy and other confirmations |
| Spoiler | TGUI particles, 180 / 200 ms | Hide balance |

## Transition per navigation
| Navigation | Transition |
|---|---|
| Push (row tap, action) | `navigateForward(path)`: View Transition crossfade, 160 ms. The new page arrives as a skeleton in its final shape |
| Pop (Telegram BackButton) | `navigateBack()`: the same crossfade. Wired in `MiniAppConfig.tsx`. Without View Transitions it navigates at once (flushSync) |
| Home row to asset detail | The only slide (`/transactions/*`, `SLIDE_PATHS` in motion.ts): 260 ms, old page -20%, coin icon is a shared element (`coinTransitionName(token)`) |
| Bottom tab switch | Instant (plain `navigate`), `hapticSelection()`, scroll position kept per tab |
| Segment / filter switch | Instant. No crossfade |
| Skeleton to content | Hard swap, no fade |
| Receive QR toggle | Card grows with `SPRING.layout`, then the QR fades/scales 0.96 to 1 (container first, content second) |
| Hide / show balance | TGUI Spoiler over the same box (`HiddenAmount`). No layout shift |
| Sheet / Modal | TGUI Modal slide up; backdrop fades |
| Result confirmed | Check icon scale 0.6 to 1 with `SPRING.pop`, then `celebrate()` once per txid |
| Balance change | NumberFlow digit roll (`BalanceHeadline`, `FlowAmount`) |
| Replace (onboarding steps, auth) | Crossfade 180 ms. No push, because back does not return there |
### Sequencing
1. Never move two large surfaces at once (keyboard or keypad out first, then the sheet).
2. Container first, content second.
3. Exits are faster than entrances and use ease-in.
4. Validation errors: colour + `hapticNotify('error')`. No shake.

Where `document.startViewTransition` is missing (Safari before 18, old WebViews) navigation is
instant. Never polyfill it.

## Press feedback
Custom tappables: `whileTap={{ scale: 0.98 }}` (cards) or `0.95` (round actions and tiles) with `SPRING.press`,
plus `hapticImpact('light')` on pointer down. TGUI Cells and Buttons have their own pressed state.

## Haptics (`@/shared/lib/telegram`)
| Event | Call |
|---|---|
| Tap on a primary or navigation control | `hapticImpact('light')` |
| Destructive confirm | `hapticImpact('heavy')` |
| Picker / segment / toggle change | `hapticSelection()` |
| Copy address; transaction confirmed (inside `celebrate`) | `hapticNotify('success')` |
| Validation error, failed transaction | `hapticNotify('error')` |
| Low TRX, risky setting, unknown outcome | `hapticNotify('warning')` |
Never on scroll, on page load (a result page counts as an action outcome), or twice per gesture.
Never `success` for a merely submitted transaction.

## BottomButton (Telegram MainButton and SecondaryButton)
Use `useMainButton(params | null)` / `useSecondaryButton` from `src/shared/lib/telegram`.
`params`: `{ text, onClick, enabled?, loading?, visible?, shine? }`. Pass `null` to hide.
- The hook returns `true` when the native button is in use. When it returns `false` (browser,
  old client) render the in-page fallback: `Button mode="filled" size="l" stretched`.
- The hook hides the button on unmount; do not hide it by hand. A leaked button is a bug.
- A label change starts a 700 ms cooldown that ignores taps (`RELABEL_COOLDOWN_MS`), so a double
  tap cannot hit the new action. Do not work around it.
- Use it for the one primary action of flow screens: Send form, Confirm, Result ("Done",
  "Try again", "Check history"), Exchange, seed confirmation. Receive uses the in-card
  "Copy address" button instead (Telegram Wallet).
  Home and asset detail have no BottomButton: the round actions are primary there.
- Text: verb plus object, with the amount where it matters: "Send 120 USDT".
- `enabled: false` while invalid, with the reason as an inline hint. `loading: true` while the
  request runs; never hide it and show a spinner elsewhere.
- Colours come from `setBottomButtonColors()` (theme button colours). Destructive flows use an
  in-page `!bg-ds-danger-solid` Button instead.
- The bottom tab bar hides while either native button is visible (`useBottomButtonsVisible`).
- SecondaryButton only for a real alternative ("Scan QR"), never for "Cancel" (BackButton does that).
