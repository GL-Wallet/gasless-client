# Components

TGUI = `@telegram-apps/telegram-ui` 2.1.13 (pinned; peer React ^18.2).
Rule: use TGUI first, then our wrapper, then custom code. Do not add new shadcn/Radix parts.

## Map: what to use
| Need | Use | Notes |
|---|---|---|
| Primary action | `Button mode="filled" size="l" stretched` or Telegram BottomButton | One per screen |
| Secondary action | `Button mode="bezeled"` | Tinted accent |
| Tertiary / link | `Button mode="plain"` or `ButtonCell` | |
| Neutral | `Button mode="gray"` | Cancel in modals |
| Destructive | `Button mode="filled" className="bg-ds-danger-solid"` | TGUI has no destructive mode |
| Wallet round action | `RoundAction` (`src/shared/ui/round-action.tsx`) | 44 px accent circle + label, press scale + haptic |
| Row / list | `Section` + `Cell` (`before`, `after`, `subtitle`, `description`) | Add `Navigation` for a chevron |
| Row as button | `ButtonCell` | "See all", "Add wallet" |
| Toggle row | `Cell` with `after={<Switch />}` | |
| Text field | `Input` (`header`, `status="error"`, `after`) | Keep react-hook-form `Form*` glue |
| Multi-line | `Textarea` | Seed import |
| Choice of 2-4 | `SegmentedControl` | Replaces our Tabs |
| Sheet / dialog | `Modal` + `Modal.Header` | Stays inside AppRoot, so TGUI colours work |
| Loading row | `Skeleton` from `src/shared/ui/skeleton.tsx` (shimmer) | Not TGUI Skeleton |
| Spinner | `Spinner size="s|m|l"` | Only inside buttons or for blocking waits |
| Empty / error page | `Placeholder` (`header`, `description`, `action`) | One action |
| Inline notice | `Banner` or `InlineStatus` (`src/shared/ui/status.tsx`) | |
| Toast | react-hot-toast on ds tokens (`toaster.tsx`) until Snackbar is wrapped | |
| Avatar | `Avatar size={20|24|28|40|48|96}` | Other sizes do not exist |
| Icon button | `IconButton mode="plain|bezeled|gray" size="s|m|l"` | Settings gear, copy |
| Seed words hidden | `Spoiler` | Words must not be in the DOM before reveal |
| Passcode | Our keypad (for now); `PinInput` candidate | Check biometrics |
| Money | `BalanceHeadline`, `FlowAmount` (wallet-home `shared.tsx`), `Amount` (`amount.tsx`) | NumberFlow animates changes |

## Wrappers we own (gaps in TGUI)
`RoundAction`, `Skeleton` (shimmer), `Amount` / `BalanceHeadline` / `FlowAmount`, `InlineStatus` /
`EmptyState`, `ErrorState` (error id + support), `AddressAvatar`, `HistorySheet`, `HistoryRow`,
receive QR box, `haptic` (`src/shared/lib/telegram-haptics.ts`), `celebrate()`, `navigateForward` / `navigateBack`.

## Gotchas
1. Pass `appearance` and `platform` to `AppRoot`. TGUI's own detection needs `window.Telegram.WebApp`, which we do not load.
2. `--tgui--*` vars exist only inside AppRoot. Portals to `body` (vaul, Radix, react-hot-toast)
   lose them: use `Modal`, or `ds-*` / `tg-*` classes that resolve from `--tg-theme-*`.
3. `Section` inserts dividers with `Children.map`. A Fragment is one child. Pass an array or direct children.
4. `Section.Header` is uppercase on iOS. Use `className="[&_*]:!normal-case"` only when needed.
5. TGUI typography sets colour and weight. Override with `!` utilities.
6. `AppRoot` is a plain div. It has `flex flex-1 flex-col`. Keep it, or pages lose full height.
7. `react-simple-pull-to-refresh` clips overflow. Full-bleed sheets need `-mx-4` on the container and `px-4` inside.
8. A `DrawerTrigger asChild` / `Modal trigger` child must forward refs (RoundAction does).
9. tailwind-merge knows our font sizes and shadows (`src/shared/lib/utils.ts`). Register any new custom size there.
10. Dynamic `import()` breaks in production because of `rollup-obfuscator`. Import small libraries statically.
