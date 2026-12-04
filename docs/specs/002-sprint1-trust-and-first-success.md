# 002: Sprint 1 — trust and first success
Status: in progress
Backlog: C1, C7, B1 (client side), S3, S4, S5, D, E2, UX-REVIEW plan items 1–6
Repos: gaslesswallet (Mini App), gasless-server-prod (bot notifications, PostHog backend)

## Problem
Users see generic or empty errors, "Failed" for transfers that went through, a
seed phrase readable through its "hidden" overlay, a dead end after wallet
creation, an empty home with no guidance, hidden fees, and "Get TRX" pushed in a
"gasless" wallet. Nothing measures the funnel. See docs/improvement/UX-REVIEW.md
in gasless-server-prod.

## Workstreams and file ownership
Agents work in the same working tree in parallel. Each edits only the files of
its workstream. Shared files are listed with their single owner.

| WS | Scope | Owns |
|---|---|---|
| A | Error system + transfer/exchange outcome UX + fee shown up front | `src/features/wallet-actions/**`, `src/pages/(wallet)/(transaction)/**`, `src/pages/(wallet)/actions/**`, `src/features/referral/**`, `src/features/Batch/Batch.ui/**` + batch pages (not `Batch.stores/store.ts`) |
| B | Onboarding, wallet setup, seed screens, post-creation → Receive, home empty state, "Get TRX" visibility | `src/pages/(app)/(onboarding)/**`, `src/pages/(wallet)/setup/**`, `src/pages/(app)/HomePage.tsx`, `src/features/wallet-setup/**` (UI only; `useImportWallet`/`useCreateWallet` logic unchanged), `src/widgets/**` used only by home, receive UI |
| C | Security + startup: S3 debug route prod-only off, S4 hidden source maps, D splash hang, user store undefined write | `src/app/_routes/**`, `src/app/_loaders/**`, `src/shared/utils/handleNewRelease.tsx`, `Caddyfile`, `vite.config.ts` `build` section only, `src/entities/user/model/store.ts` |
| D | Bot notifications: incoming USDT + transfer status; write-access prompt | gasless-server-prod `apps/app/src/bot/**`, new `apps/app/src/notifications/**`, minimal hooks in transfer/exchange services (call a notifier after the existing success/failure points; no change to money logic); Mini App: new `src/features/notifications/**` |
| E | PostHog: Mini App + backend, same identity, session linking, masking | Mini App: new `src/shared/lib/analytics/**`, `src/app/_providers/**`, `src/app/main.tsx` (init only); backend: new `apps/app/src/analytics/**`, `app.module.ts` registration |

Not owned by anyone (do not edit): `src/features/Batch/Batch.stores/store.ts`,
`src/kernel/tron/model/service.ts` (owner's uncommitted work), `src/dev/**`,
`vite/**`, `src/shared/lib/api-error.ts`, `src/shared/ui/error-state.tsx` (done).

## Shared contracts (already in place)
- `getErrorInfo(error)` in `src/shared/lib/api-error.ts` → `{ code, serverMessage, status, operationId, outcomeUnknown }`.
- `<ErrorState title description error actions />` in `src/shared/ui/error-state.tsx`.
- Support link: `VITE_SUPPORT_URL` (optional).

## i18n rule
Do not edit `public/locales/*/translation.json`. Each workstream writes its new keys
to `docs/specs/i18n/002-<ws>.json` as `{ "en": {...}, "ru": {...}, "uk": {...} }`
using the final nested key paths. The coordinator merges them. Ukrainian and
Russian text must be natural, not literal.

## Analytics events (WS E defines the module; A, B, D call it)
`import { track } from '@/shared/lib/analytics'` — no-op until WS E lands; WS E
creates the module first with this exact API: `track(event: AnalyticsEvent, props?: Record<string, unknown>)`.

| Event | Where | Props |
|---|---|---|
| `onboarding_viewed` | onboarding | `step` |
| `wallet_created` / `wallet_imported` | setup | — |
| `seed_backup_confirmed` | seed confirm | — |
| `receive_viewed` | receive screen | `source` (post_create / home / empty_state) |
| `deposit_detected` | home (balance 0 → >0) | `token` |
| `transfer_started` | send confirm | `token`, `optimized` |
| `transfer_succeeded` / `transfer_failed` / `transfer_outcome_unknown` | transfer result | `token`, `code` |
| `exchange_started` / `exchange_succeeded` / `exchange_failed` | exchange | `code` |
| `notifications_prompt_shown` / `notifications_enabled` | WS D | — |
Never put addresses, amounts above bucket level, seed, keys or PIN in props.

## Behaviour changes
- A: every failure uses ErrorState (what happened, what to do, error id). Transfer
  outcome "unknown" shows a "may already be sent — check history before retrying"
  screen instead of "Failed", with a link to history. Fee range shown before the
  form is complete (from the existing fees endpoint). TRX MAX reserves the
  bandwidth fee and revalidates the form. Exchange/referral/batch show ErrorState
  instead of blank values.
- B: one value-proposition onboarding screen ("Send USDT from your own wallet
  without TRX"); clear primary/secondary buttons; seed words not rendered until
  revealed, no clipboard copy of the seed; confirmation asks "word #N";
  after creation go to Receive (address, QR, copy); home empty state "Deposit
  USDT to start"; "Get TRX" shown only when TRX is needed (USDT > 0 and TRX below
  the fee) or as a secondary action.
- C: debug storage page only in dev; `build.sourcemap: 'hidden'` and Caddy refuses
  `*.map`; splash never hangs (finally + timeout + retry); no undefined CloudStorage writes.
- D: bot sends "Received X USDT" for incoming USDT to wallets of opted-in users,
  and "Sent / Failed / Pending" after transfers and exchanges, with a button that
  opens the Mini App. Mini App asks for write access at a useful moment.
- E: PostHog in the Mini App (posthog-js, masked replay off by default) and backend
  (posthog-node), same distinct_id, `tracing_headers` session linking. Disabled
  when keys are absent.

## Out of scope
Money-flow semantics (idempotency keys, retry rules, batch engine, exchange
server errors) — Sprint 2. No deploys. No commits.

## Verification
- `tsc` + eslint clean for both repos' touched files; backend unit tests for new services.
- Browser-mode run with screenshots of changed screens.
- 2 Opus reviewers after the sprint (rule).
