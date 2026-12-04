# Components

TGUI = `@telegram-apps/telegram-ui` 2.1.13 (pinned; peer React ^18.2).
Rule: TGUI first, then our wrapper, then custom code. Do not add new shadcn/Radix/vaul parts.

## Map: what to use
| Need | Use | Notes |
|---|---|---|
| Primary action, flow screen | `useMainButton({ text, onClick, enabled, loading })` | Returns `true` when the native button is used. Otherwise render the in-page fallback (next row). See `motion.md` BottomButton |
| Primary action, in-page | TGUI `Button mode="filled" size="l" stretched` | One per screen |
| Secondary action | `Button mode="bezeled"` | Tinted accent |
| Tertiary / link | `Button mode="plain"` or `ButtonCell` | |
| Neutral (Cancel in a modal) | `Button mode="gray"` | |
| Destructive confirm | `Button mode="filled" className="!bg-ds-danger-solid !text-white"` | TGUI has no destructive mode. Destructive row: `ButtonCell mode="destructive"` |
| TGUI Button modes | `filled`, `bezeled`, `plain`, `gray`, `outline`, `white`; sizes `s`, `m`, `l` | `outline` and `white` are not used. Give `size="m"` buttons `className="min-h-11"` (44 px) |
| Legacy button (unmigrated screens) | `src/shared/ui/button.tsx` variants `primary`, `secondary`, `neutral`, `ghost`, `plain`, `destructive` (+ aliases `default`, `outline`, `link`) | Do not use on migrated screens |
| Wallet action tile | `ActionTiles` / `Tile` (`src/widgets/wallet-home/ui/HomeSections.tsx`) | 4-column grid, 84 px tall, tinted icon circle, press 0.95. |
| Illustration slot | `Illustration name=…` (`src/shared/ui/illustration.tsx`) | Fill `ILLUSTRATIONS` with light/dark assets; placeholder glow until then. Our art only. |
| Asset detail round action | `RoundAction` (`src/shared/ui/round-action.tsx`) | 44 px circle, 76x66 tap area, focus ring, press scale + haptic, forwards ref |
| Row / list | TGUI `Section` + `Cell` (`before`, `after`, `subtitle`, `subhead`, `multiline`) | `Navigation` in `after` for a chevron |
| Tappable row | `Cell Component="button" type="button" className="w-full text-left"` | Never a clickable `div`. Toggle row: `Cell Component="label"` + `after={<Switch />}` |
| Row as a button | `ButtonCell` | "See all", "Show more", "Remove wallet" (`mode="destructive"`) |
| Text field | TGUI `Input` (`header`, `status="error"`, `after`) | Keep react-hook-form glue |
| Multi-line | `Textarea` | Seed import |
| Choice of 2-4 | `SegmentedControl` | |
| Sheet / dialog | TGUI `Modal` + `ModalHeader` (`src/shared/ui/modal-header.tsx`) + `className="!bg-ds-bg"` | `ModalHeader` gives the dialog its accessible title |
| Loading | `Skeleton` (`src/shared/ui/skeleton.tsx`, shimmer) | Not TGUI Skeleton |
| Spinner | TGUI `Spinner size="s" \| "m" \| "l"` | `s` in buttons and rows, `l` in the result icon. Never a full-page spinner after first load |
| Empty page or section | TGUI `Placeholder` (`header`, `description`, `action`, icon as children) | One action at most |
| Error | `ErrorState` (`src/shared/ui/error-state.tsx`) | See below |
| Inline notice | `InlineStatus` (`src/shared/ui/status.tsx`, tones info/success/warning/danger) | |
| Toast | react-hot-toast via `Toaster` (`src/shared/ui/toaster.tsx`): bottom pill, icon left, 2.5 s (errors 4 s), above the safe area | Decision: TGUI `Snackbar` is not used (one-at-a-time, needs a queue, portals lose TGUI vars) |
| Bottom tab bar | `TabBar` (`src/widgets/tab-bar`) | Render it only in the four tab root pages. Hides itself while a native bottom button is visible |
| Hidden money | `HiddenAmount` (`src/shared/ui/hidden-amount.tsx`) around any balance or row amount | Follows `useBalanceHidden()`; never on forms or confirm |
| Setup progress | `ProgressRing` (`src/shared/ui/progress-ring.tsx`) | Decorative; state the progress in text |
| Filter chips | `button role="tab"` pills, `min-h-11`, active `bg-ds-accent` (Activity) | Instant switch, `hapticSelection()` |
| Info rows (key · value) | `Section` + `Cell` with `after`, label in `text-ds-text-secondary` | Receive facts; no `Navigation` unless it opens something |
| Risk list | `Section header="Important to know"` + `Cell multiline` with a dot `before` | 2-3 items, one sentence each |
| Avatar | TGUI `Avatar size={20\|24\|28\|40\|48\|96}` | Coin icons 48 in rows, 96 img on asset detail |
| Address avatar | `AddressAvatar` (exported from `@/widgets/wallet-home`) | Hue from the address + two letters |
| Icon button | TGUI `IconButton mode="plain" size="l"` | `size="l"` is the 44 px minimum. Always `aria-label` |
| Segmented switch | TGUI `SegmentedControl` with `className="!h-auto !flex-none"` in flex columns | Receive USDT / TRX |
| Seed words hidden | our reveal mask for now (`Spoiler` only if words are not in the DOM before reveal) | |
| Passcode | our keypad (`src/kernel/auth/ui/PasscodePad.tsx`). TGUI `PinInput` is **not** used | Kernel code; changes need a security review (`flows.md`) |
| Money | `BalanceHeadline`, `FlowAmount` (wallet-home), `Amount` (`amount.tsx`); `formatUsd`, `formatToken` | NumberFlow digit roll, tabular numbers |

## ErrorState
`<ErrorState title description? error? errorId? tone="danger"|"warning" actions? children? />`
- `title`: what happened. `description`: what to do (falls back to a generic hint by error kind).
- `error` (`AppErrorInfo`) shows "Error ID: code · operationId" with a 44 px copy button.
  `errorId` does the same for a plain id (a txid).
- `tone="warning"` is the unknown-outcome template ("may already be sent").
- `actions`: buttons/links in here get a 44 px minimum height. On flow screens the recovery action
  is usually the MainButton instead, and `actions` stays empty.
- `children`: extra detail (transaction hash link).

## Wrappers we own (gaps in TGUI)
`RoundAction`, `Skeleton`, `BalanceHeadline` / `FlowAmount` / `Amount`, `InlineStatus` / `EmptyState`,
`ErrorState`, `ModalHeader`, `AddressAvatar`, `HistorySheet`, `HistoryRow` (both exported from
`@/widgets/wallet-home`), receive QR box, `celebrate()`, `navigateForward` / `navigateBack`.
Legacy, do not use on new screens: `src/shared/ui/section.tsx` (PoC Section/Cell), `link-item`,
`switch-item`, `action-item`, `drawer.tsx` (vaul), `magicui/*`.

## Gotchas
1. Pass `appearance` and `platform` to `AppRoot`. TGUI's own detection needs `window.Telegram.WebApp`, which we do not load.
2. `--tgui--*` vars exist only inside AppRoot. Portals to `body` (vaul, Radix, react-hot-toast)
   lose them. The `tg-*` Tailwind colours map onto `--ds-*` on `:root`, so they work everywhere.
3. `Section` inserts dividers with `Children.map`. A Fragment is one child: pass an array (filter falsy).
4. `Section.Header` is uppercase on iOS. Use `className="[&_*]:!normal-case"`.
5. TGUI typography and Cell subtitles use the raw hint colour (3.3:1 on white). Wrap hint text in
   `<span className="text-ds-text-secondary">`.
6. `AppRoot` is a plain div with `flex flex-1 flex-col`. Keep it, or pages lose full height.
7. `react-simple-pull-to-refresh` clips overflow. Full-bleed sheets need `-mx-4` on the container and `px-4` inside.
8. A `Modal trigger` / `DrawerTrigger asChild` child must forward refs (RoundAction does).
9. tailwind-merge knows our font sizes and shadows (`src/shared/lib/utils.ts`). Register any new size there.
10. **Dynamic `import()` and the obfuscator.** `rollup-obfuscator` transforms `.ts` modules before
    Rollup resolves imports. `splitStrings` must stay **off** in `vite.config.ts`, or the specifier
    becomes a concatenation and ships as a bare `import("pkg")` that fails at runtime. A lazily
    loaded library must also return `undefined` from `manualChunks`, or it lands in `vendor` and
    loads at startup. Check `dist/assets/index-*.js` after `npm run build` (canvas-confetti is the example).
11. Cell as `button` centres its text (button default). Always add `text-left w-full`.
12. A page that is a flex column inside the min-height frame shrinks its children: add `[&>*]:shrink-0`
    (Receive clipped its address card without it).
13. TGUI `Spoiler` paints `bg_color` over the text and toggles itself on tap. `HiddenAmount` makes the
    layer transparent, hides the text with `invisible` and sets `pointer-events-none`.
