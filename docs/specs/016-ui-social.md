# 016: Social payments UI redesign (TGUI-first, Walt patterns)
Status: in review (branch `ui/social`, from `feat/tgui` e78964f). Every feature stays behind its flag.
Backlog: spec 003 features on the spec 005 design system; owner rule "use more TGUI, more Walt"
Repos: gaslesswallet only. Backend needs the `proto/social-payments` merge (see Backend).
Design gates: `docs/design/UI-SCORE.md` (every variant 90+), `docs/design/TGUI-FIRST.md`.

## Problem
The spec 003 prototype (`proto/social-payments`) was built on shadcn before the TGUI decision
(spec 005). It used 0 TGUI imports, custom type sizes and toasts. Round 1 screenshot scores were
59–80/100: low-contrast filled buttons, two primaries per sheet, dead ends (no Done after a
claim, a progress button that read "..."), receipt data that did not match the payment, and
truncation at 360 px.

## Change
Port the five social features onto `feat/tgui` and rebuild the screens with TGUI components and
Walt flow patterns. Behaviour, API calls, flags and the check key scheme are unchanged.

| Screen | Pattern |
|---|---|
| Payment request | Amount-first form (Placeholder header, amount hero, note Input). Result is a request card: Section Cell with avatar and "valid until", Amount, note, address + network, QR toggle, Copy link (Snackbar), MainButton "Share to chat". |
| Pay sheet | Home banner (`Pay` / dismiss) morphs (View Transition) into a TGUI Modal: requester Cell, Amount, "Requests can be faked" notice, Section of Cells (To · TRON network, Pay from, Network fee, Total). MainButton "Pay X USDT". After the passcode the same sheet shows Sending… (spinner sticker, Timeline signed / sent / waiting) then Paid (spring check pop). |
| Receipt | Paper card inside the pay sheet (or its own Modal from the result page): Illustration, Amount, perforation, Section (To with name + avatar, From, Network), verified footer. MainButton "Share to chat". |
| Address book | Section "Recent" of Cells with PersonAvatar (initials, gradient from address), mono short address, check mark when selected. Save-contact Cell with Input. |
| @username | Resolver Cells (searching, found + Use, not found + Invite). "Find me by username" page: Placeholder, Switch Cell, "Who sees what" Section. Home invite Banner. |
| Checks | Create: Placeholder + editable Amount, review Section (fees, your TRX), warning Cells, consent Checkbox (MainButton scrolls to it until ticked), progress Timeline, created card with Copy link + QR. Manage: list Cells with status, detail Modal (MainButton = send again or reclaim). |
| Claim | Placeholder, link Input that becomes a "Check link added" Cell, preview Amount, MainButton "Claim X USDT", done Placeholder with spinner then check sticker, MainButton Done. Static `claim.html` landing. |

Rules kept everywhere: one MainButton per state (a sheet that drives it sets
`useSocialSheetStore.open`, and the page under it passes `null`); TGUI Typography only
(LargeTitle, Title, Headline, Text, Subheadline, Caption) via `ui/kit/Amount` and Placeholder;
Snackbar (`ui/kit/Snack`) instead of `react-hot-toast`; `.social-ink` raises link and hint
colours to at least 4.5:1 (Telegram's link blue is 2.6–4:1 on light surfaces).

TGUI imports in `src/features/social`: 0 (prototype) → 43 / 12 components (first port) →
82 / 21 components (Avatar, Banner, Button, ButtonCell, Caption, Cell, Checkbox, Headline,
IconButton, Input, LargeTitle, Modal, Navigation, Placeholder, Section, Snackbar, Spinner,
Subheadline, Switch, Tappable, Timeline).

### Safety design (unchanged, spec 003 §5)
- The check key travels only in the URL fragment (`claim.html#k=<64 hex>`), never to a server.
- The key is saved to Telegram CloudStorage and read back before any money moves
  (progress step 1 "Save the check key"). An interrupted check can always be reclaimed.
- `claim.html` takes the Mini App link from `VITE_APP_SHARE_LINK` at build time, never from
  the URL, and its CSP blocks every network request (`connect-src 'none'`).
- The pay sheet names the network, shows the full address in two halves and the total, and
  warns that requests can be faked. The receipt amount and parties come from the chain.

### Shared files (additive edits only)
| File | Edit |
|---|---|
| `src/shared/constants/routes.ts` | social routes |
| `src/app/_routes/index.tsx`, `src/app/_loaders/index.tsx` | lazy social pages |
| `src/app/_configs/MiniAppConfig.tsx` | start-param actions (`pay_`, `claim`) |
| `src/app/_providers/AnalyticsBridge.tsx` | social events |
| `src/pages/(app)/HomePage.tsx` | `IncomingRequestBanner`, `IncomingInvitesBanner` |
| `src/pages/(app)/(settings)/AppSettingsPage.tsx` | "Payments" section rows |
| `src/pages/(wallet)/(transaction)/TransactionResultPage.tsx` | Share receipt; MainButton yields while a social sheet is open |
| `src/widgets/wallet-home/ui/hubs/ReceiveHub.tsx`, `SendHub.tsx` | "Request a specific amount", "Claim a check" rows |
| `src/features/transfer/ui/WalletTransferForm.tsx` | recent recipients, @username, prefill from a request |
| `src/features/wallet-setup/model/useSignOut.ts` | clear social local data on sign-out |
| `src/kernel/tron/model/service.ts` | check address helpers |
| `src/shared/config/flags.ts` | `socialPayments` + five `VITE_FF_*` + `VITE_FF_PAY_REMINDERS` |
| `src/shared/lib/telegram/share.ts`, `index.ts` | `shareWithFallback` (prepared message, then share URL) |
| `src/shared/ui/modal-header.tsx` | Android: visually hidden `Drawer.Title` (fixes the "DialogContent requires DialogTitle" console error) |
| `src/dev/telegram-env.ts` | mock start param |
| `vite.config.ts` | `claim.html` as the second build entry |
| `.env.example`, `.env.browser.example` | flags and `VITE_APP_SHARE_LINK` |

`claim.html` uses hex colours: it is a static page outside the app, with no access to the
Telegram theme or the token CSS. This is the one exception to the token rule.

i18n: `docs/specs/i18n/ui-social.json` ({en, ru, uk}, 253 `social.*` keys). `public/locales`
is not edited on this branch; merge the fragment when the branch lands.

## Out of scope
- "Remind monthly" on paid requests: built, behind `VITE_FF_PAY_REMINDERS` (off); needs a
  reminders spec and a bot job.
- Seed-derived check keys (would remove the CloudStorage dependency): needs its own spec.
- Moving `ui/kit/Illustration` and `PersonAvatar` to `src/shared/ui`.
- Contrast of shared screens (Home action labels, Settings section headers, "Remove Wallet").

## Backend
Merge `proto/social-payments` in gasless-server-prod: `SOCIAL_PAYMENTS_ENABLED`,
`TMA_DIRECT_LINK`, `expiresAt` on requests, the receipts endpoint. No backend change on this branch.

## Risks and rollout
- Flags off by default. Turn on per feature for QA (`VITE_FF_*`), then `VITE_FLAG_SOCIAL_PAYMENTS`.
- View Transition morph needs Chrome 111+ / Safari 18+; elsewhere the sheet opens normally.
  Reduced motion skips it.
- `rollup-obfuscator` only transforms `.js`/`.ts` (default include); `.tsx` UI is minified, not
  obfuscated. Unchanged from `feat/tgui`.

## Verification
- `tsc -p tsconfig.app.json`, `eslint src/features/social` and the shared files: 0 errors.
- `npm run build` with the obfuscator: `dist/index.html` + `dist/claim.html` (second entry,
  share link baked in).
- Playwright harness (fake TronGrid + API): 31 shots × light/dark × iOS/Android × 390/360,
  automatic checks (overflow, clipping, tap targets, contrast, console errors).
- Videos: request → pay, check create → claim.
- UI-SCORE: two independent Opus judges per round, lower total counts.
  Results in `docs/design/scores/<screen>.json`.

SCORES_TABLE
