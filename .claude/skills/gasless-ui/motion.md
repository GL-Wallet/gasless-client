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
  - CSS animations (skeleton shimmer, spinners): use `motion-safe:`; a spinner may keep turning.
- Motion explains a change of place or state. If removing it loses no meaning, remove it.
- Never block input during an animation. Interruptible springs only.
- Load heavy assets (Lottie, images over 50 KB, confetti) lazily, after first paint.

## Numbers
| Token | Value | Use |
|---|---|---|
| `EASE_IOS` | cubic-bezier(0.32, 0.72, 0, 1) | Page push/pop, sheet enter |
| `DURATION.instant` | 100 ms | Press feedback, toggles |
| `DURATION.fast` | 180 ms | Small enter/exit, list items, fades |
| `DURATION.base` | 320 ms | Page push/pop, sheets |
| `SPRING.press` | stiffness 700, damping 45 | Press-scale release (no overshoot) |
| `SPRING.pop` | stiffness 500, damping 22 | Small overshoot: result check icon |
| `SPRING.sheet` | stiffness 420, damping 40, mass 0.9 | Bottom sheets, modals |
| `SPRING.layout` | stiffness 380, damping 36 | Layout moves inside a page |
| `listStagger` | 30 ms per item, 50 ms delay, y 8 px to 0, fast | First render of lists (cap about 8 items) |
| Skeleton shimmer | 1.4 s linear, translateX | Loading |

## Transition per navigation
| Navigation | Transition |
|---|---|
| Push (row tap, action) | `navigateForward(path)`: View Transition, new page slides in from the right, old page moves -30% and fades, 320 ms EASE_IOS |
| Pop (Telegram BackButton) | `navigateBack()`: the reverse. Wired in `MiniAppConfig.tsx`. Without View Transitions it navigates at once (flushSync) |
| Home row to asset detail | Same push. Coin icon is a shared element: `style={coinTransitionName(token)}` on both images |
| Tab or segment switch | Crossfade 180 ms. No slide |
| Sheet / Modal | TGUI Modal slide up; backdrop fades |
| Result confirmed | Check icon scale 0.6 to 1 with `SPRING.pop`, then `celebrate()` once per txid |
| Balance change | NumberFlow digit roll (`BalanceHeadline`, `FlowAmount`) |
| Replace (onboarding steps, auth) | Crossfade 180 ms. No push, because back does not return there |
Where `document.startViewTransition` is missing (Safari before 18, old WebViews) navigation is
instant. Never polyfill it.

## Press feedback
Custom tappables: `whileTap={{ scale: 0.98 }}` (cards) or `0.92` (round actions) with `SPRING.press`,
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
  "Try again", "Check history"), Receive ("Copy address"), Exchange, seed confirmation.
  Home and asset detail have no BottomButton: the round actions are primary there.
- Text: verb plus object, with the amount where it matters: "Send 120 USDT".
- `enabled: false` while invalid, with the reason as an inline hint. `loading: true` while the
  request runs; never hide it and show a spinner elsewhere.
- Colours come from `setBottomButtonColors()` (theme button colours). Destructive flows use an
  in-page `!bg-ds-danger-solid` Button instead.
- SecondaryButton only for a real alternative ("Scan QR"), never for "Cancel" (BackButton does that).
