# Motion, haptics, BottomButton

Code: `src/shared/lib/motion.ts`, `telegram-haptics.ts`, `celebrate.ts`, View Transitions CSS at
the end of `src/app/_styles/globals.css`. Libraries: `motion` 14 (`motion/react`), `@number-flow/react`,
`canvas-confetti`.

## Rules
- Animate only `transform` and `opacity`. Never animate width, height, top, box-shadow or filter.
  That keeps 60 fps on low-end Android WebViews.
- Every animation has a reduced-motion path. `prefersReducedMotion()` disables view transitions and
  confetti. The motion library honours the OS setting. CSS uses `motion-safe:`.
- Motion explains a change of place or state. If removing it loses no meaning, remove it.
- Never block input during an animation. Interruptible springs only.
- Load heavy assets (Lottie, images over 50 KB) lazily, after first paint.

## Numbers
| Token | Value | Use |
|---|---|---|
| `EASE_IOS` | cubic-bezier(0.32, 0.72, 0, 1) | Page push/pop, sheet enter |
| `DURATION.instant` | 100 ms | Press feedback, toggles |
| `DURATION.fast` | 180 ms | Small enter/exit, list items, fades |
| `DURATION.base` | 320 ms | Page push/pop, sheets |
| `SPRING.press` | stiffness 700, damping 30 | Press-scale release |
| `SPRING.sheet` | stiffness 420, damping 40, mass 0.9 | Bottom sheets, modals |
| `SPRING.layout` | stiffness 380, damping 36 | Layout moves inside a page |
| `listStagger` | 30 ms per item, 50 ms delay, y 8 px to 0, fast | First render of lists (cap about 8 items) |
| Skeleton shimmer | 1.4 s linear, translateX | Loading |

## Transition per navigation
| Navigation | Transition |
|---|---|
| Push (row tap, action) | `navigateForward(path)`: View Transition. New page slides in from the right (100% to 0). The old page moves -30% and fades. 320 ms EASE_IOS. |
| Pop (Telegram BackButton) | `navigateBack()`: the reverse. Wired in `MiniAppConfig.tsx`. |
| Home row to asset detail | Same push. The coin icon is a shared element: `style={coinTransitionName(token)}` on both the 48 px Avatar and the 96 px img. |
| Tab or segment switch | Crossfade 180 ms. No slide. |
| Sheet / Modal | Slide up with SPRING.sheet. The backdrop fades 180 ms. |
| Result "Sent" | Check icon scale 0.6 to 1 with SPRING.press, then `celebrate()` once. |
| Balance change | NumberFlow digit roll (`BalanceHeadline`, `FlowAmount`). |
| Replace (onboarding steps, auth) | Crossfade 180 ms. No push, because back does not return there. |
Fallback: where `document.startViewTransition` is missing (Safari before 18, old WebViews), the
navigation is instant. Never polyfill it.

## Press feedback
Tappable custom parts: `whileTap={{ scale: 0.98 }}` (cards) or `0.92` (round actions) with
SPRING.press, plus `haptic.impact('light')` on pointer down. TGUI Cells and Buttons have their own pressed state.

## Haptics (`haptic` from `telegram-haptics.ts`)
| Event | Call |
|---|---|
| Tap on a primary or navigation control | `haptic.impact('light')` |
| Destructive confirm | `haptic.impact('heavy')` |
| Picker / segment / toggle change | `haptic.selection()` |
| Copy address, transaction sent | `haptic.notify('success')` |
| Validation error, failed transaction | `haptic.notify('error')` |
| Low TRX, risky setting | `haptic.notify('warning')` |
Do not fire haptics on scroll, on page load, or more than once per gesture.

## BottomButton (Telegram MainButton)
- Use it for the one primary action of flow screens: Send form, Confirm, Result "Done", Exchange,
  seed confirmation. Home and asset detail have no BottomButton. The round actions are primary there.
- The text is a verb plus the object, with the amount where it matters: "Send 120 USDT".
- Disabled (`isEnabled: false`) while invalid. Show the reason as an inline hint, never only in the button.
- Loading: `showProgress` while the request runs. Never hide the button and show a spinner elsewhere.
- Colour: the default theme button colour. Destructive flows use an in-page `bg-ds-danger-solid` Button instead.
- Hide it on unmount and on route change. A leaked BottomButton on the next screen is a bug.
- SecondaryButton only for a real alternative ("Scan QR"), never for "Cancel" (use the BackButton).
- In browser dev mode (no Telegram), render an in-page `Button mode="filled" stretched` fallback at the bottom.
