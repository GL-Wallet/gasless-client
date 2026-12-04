# Do / don't and review checklist

## Do
- Use TGUI parts and our wrappers from `components.md`.
- Give each screen one primary action.
- Use theme colours only (`tg-*`, `ds-*`).
- Build loading, empty and error states in the final shape.
- Use `navigateForward` / `navigateBack` for page changes.
- Use `hapticImpact` / `hapticNotify` / `hapticSelection` per the table in `motion.md`.
- Format money with `BalanceHeadline`, `FlowAmount` or `Amount`, and use tabular numbers.
- Check both themes and the 360 px width.
- Show the fee (in TRX) and every blocking error before the confirm step, each with its fix.
- Put empty states inside the card that will hold the data.
- Show the cached value with "Updating…" instead of a skeleton after the first launch.

## Don't
- Add hex colours, gradients, glows, glass, or magicui effects.
- Add a theme toggle or a custom header with a back arrow.
- Add more than one filled button on a screen.
- Use outlined boxes as buttons.
- Show "-", "NaN", "undefined" or a bare token symbol while loading.
- Use a full-screen spinner after the first app load.
- Animate layout properties. Add motion without a reduced-motion path.
- Add a dynamic `import()` without checking the production build (`components.md` gotcha 10).
- Put `_` in Tailwind arbitrary `var()` values.
- Add new shadcn, Radix or vaul components.
- Import the Telegram SDK outside `src/shared/lib/telegram/`.
- Celebrate, say "Sent" or fire a success haptic before the chain confirms.
- Write "no TRX needed" or "paid in USDT" about transfers.
- Add list stagger, shimmer sweeps, shakes or bounces (`SPRING.pop` on the result check is the only bounce).
- Show the tab bar on a flow screen, or a Telegram BackButton on a tab root.
- Ask for Add to Home Screen before the first success.

## Review checklist (run before calling a screen done)
1. [ ] Compared with the matching reference image in light and dark.
2. [ ] Exactly one primary action. The BottomButton hides on unmount.
3. [ ] No hex colours in the diff (`git diff | grep -E "#[0-9a-fA-F]{3,6}"` only in tokens.css).
4. [ ] Text contrast is at least 4.5:1 (status text uses `ds-*`).
5. [ ] Loading, empty, error and offline states exist and keep the layout.
6. [ ] Copy follows `copy.md`. Strings use `t()` with en/ru/uk keys. Amounts include the token.
6a. [ ] Fee copy says TRX. Result states follow `templates.md` (submitted is neutral).
7. [ ] Touch targets are at least 44 x 44 px.
8. [ ] Safe areas: nothing under the notch, the home indicator or fullscreen header buttons.
8a. [ ] Interactive rows are buttons; icon buttons have `aria-label`; Modals use `ModalHeader`.
9. [ ] Navigation uses push/pop helpers. The Telegram BackButton works.
10. [ ] Haptics fire once per action and never on load.
11. [ ] Reduced motion: emulate `prefers-reduced-motion: reduce`. Nothing slides or bursts.
12. [ ] Works at 360 px wide, in Russian, and with long values (1,234,567.89 USDT; 34-character addresses).
13. [ ] tsc, eslint (0 errors) and build pass. New lazy imports resolve to chunks in `dist/`.
14. [ ] Run `quality.md` (i18n, a11y, performance, loading states).
15. [ ] Amounts hide with the balance toggle (home, asset rows, history) and never on forms or confirm.
16. [ ] Every money screen shows the network ("TRON (TRC-20)") somewhere the user can check it.
