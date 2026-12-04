# Specs

One file per change that touches behaviour, money flow, or developer workflow.
Write the spec before the code. Update its status when the change ships.

- File name: `NNN-short-title.md`, numbered in order.
- Backlog IDs (A3, B1, C8, ...) refer to the support-chat triage of 2026-12-04.
- Changes that span repos get one spec in the repo that owns most of the change.
  The other repos link to it.

## Template

```md
# NNN: Title
Status: draft | in progress | shipped (commit) | dropped
Backlog: <IDs>
Repos: <repos touched>

## Problem
What users or developers hit, with evidence (support messages, Sentry, data).

## Change
What we build. Behaviour before and after.

## Out of scope

## Risks and rollout
Money-flow risk, migration, feature flag, deploy order between repos.

## Verification
How we know it works: tests, manual steps, metric to watch.
```

## Index

| # | Title | Status | Backlog |
|---|---|---|---|
| 001 | [Browser and tunnel dev mode](001-browser-dev-mode.md) | in progress | DX |
| 002 | [Sprint 1: trust and first success](002-sprint1-trust-and-first-success.md) | in progress | C1, C7, B1, S3–S5, D, E2 |
| 003 | [Social payments: requests, receipts, address book, @username, checks](003-social-payments.md) | draft | growth |
| 004 | [Telegram SDK upgrade and native Mini App UX](004-sdk-v3-native.md) | in progress | platform 4, 5, 6; DX |
| 005 | [Design system: TGUI, Telegram Wallet look](005-design-system.md) | in progress | UX-REVIEW |
| 006 | [Test in real Telegram during development](006-real-telegram-dev.md) | in progress | DX |
| 007 | [Use Gasless with your own wallet](007-own-wallet.md) | prototype | own wallet, plain web |
| 010 | [Wallet-grade layout, flows and feature IA](010-wallet-ux-redesign.md) | in progress | UX-REVIEW; Walt gap analysis |
| 011 | [Visual direction: Telegram-native, Telegram animated stickers](011-visual-direction.md) | draft | owner requests 2026-12-04 |
| 012 | [Onboarding UI redesign](012-ui-onboarding.md) | in progress | UI redesign |
| 015 | [Own-wallet UI: connect, switcher, signing](015-ui-own-wallet-switcher.md) | built | own wallet, wallet switcher |
| 017 | [Preview the UI without a backend or Telegram](017-dx-preview.md) | in review | DX |
