# Quality: i18n, accessibility, safe areas, performance, loading states

## i18n (en, ru, uk)
- Every string: `t('area.key', 'English default')`. Add the key to `public/locales/en`, `ru` and
  `uk/translation.json` in the same commit. A missing ru/uk key is a bug, not a fallback.
- Design for +30% length: Russian and Ukrainian run about a third longer. Buttons and Cells wrap
  or truncate with an ellipsis, never overflow. Check the longest locale at 360 px.
- Plurals: i18next `count` with `_one`, `_few`, `_many`, `_other` for ru/uk (`_one`, `_other` for
  en). Never "1 transactions" or `count + ' items'`.
- Numbers, money and dates: `Intl` with `i18n.language` (see `copy.md` rule 5 and 7).
- Interpolate whole phrases (`'Send {{amount}} {{token}}'`), never glue translated fragments.

## Accessibility
- Every tap target is at least 44x44 px: `IconButton size="l"`, `min-h-11` on `size="m"` buttons,
  RoundAction tap area 76x66.
- Interactive rows are `button` or `a` (Cell `Component="button"`), never a clickable `div`.
  Toggle rows are `label` + `Switch`.
- Icon-only controls have `aria-label`. History rows have a full `aria-label` ("Received 120 USDT
  from TXYZ…, today at 11:08").
- Visible focus: `focus-visible:ring-2 ring-ds-accent` on custom parts (RoundAction has it).
- Contrast: body and hint text 4.5:1 (`ds-text-secondary`, not `tg-hint`). Exceptions in `tokens.md`.
- Every Modal has a title through `ModalHeader` (screen readers announce it).
- Status is not colour only: received amounts carry "+" and the word "Received".
- Reduced motion: see `motion.md`.

## Safe areas and fullscreen
- MainLayout pads top/bottom with `--ds-safe-top` / `--ds-safe-bottom` and left/right insets.
  Do not add your own notch offsets.
- In fullscreen Telegram the content-safe inset includes Telegram's header buttons: nothing
  tappable under them.
- Bottom-anchored in-page content (Modal actions, fallback buttons) adds `var(--ds-safe-bottom)`.
- The native BottomButton handles its own inset; do not pad for it.

## Performance budget
- Main bundle: no new dependency over 10 KB gz on the startup path without a note in spec 005.
- Lazy-load anything not needed for first paint (confetti, Lottie, QR scanner). Follow the
  obfuscator rule (`components.md` gotcha 10) and check the built output.
- Lists: render at most about 20 rows per page; use "Show more" (`useInfiniteQuery`), not a
  thousand rows.
- `motion`: `m` components inside `LazyMotion`, never the full `motion` import.
- No polling faster than 3 s; stop polling on unmount and on a final state.
- Images: coin icons are small local files; anything over 50 KB is lazy.

## Skeleton, empty, error
- Loading: `Skeleton` in the exact final shape (same height, same radius). No layout jump when
  data arrives. No full-page spinner after first load.
- Show cached data while refetching; skeleton only when there is nothing to show.
- Empty: TGUI `Placeholder` or a card with one clear next step ("Receive USDT"). Never a blank area.
- Error: `ErrorState` with what happened, what to do, the error id and one retry.
- Never render "-", "NaN", "undefined", "$0" for "unknown" or a bare token symbol while loading.
