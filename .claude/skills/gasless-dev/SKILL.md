---
name: gasless-dev
description: Run, see and test the Gasless Mini App locally without a backend or Telegram. Load before you start a dev server, take screenshots, write or run Playwright tests, preview branches, debug a white page, or score UI (npm run ui:score) in this repo. Covers mock mode and scenarios, ports and deps caches (so parallel agents do not clash), screenshots, the branch hub, doctor, and the UI-score judge loop with its JSON schema.
---

# Gasless dev (mock mode, screenshots, UI score)

Background: `openspec/specs/dev-experience/spec.md`. Human guide: `docs/dev-setup.md` (top section).

## Run the app (no backend, no Telegram, no token)
```bash
npm ci                                   # once per worktree
DEV_PORT=<your port> npm run dev:mock    # http://localhost:<port>  (plain http, no cert)
```
- PIN of every seeded wallet: `111111`.
- URL options: `?scenario=` `funded` (default) | `new-user` | `empty` | `low-trx` | `errors-network` |
  `outcome-unknown`; `&theme=light|dark`; `&platform=ios|android|tdesktop`; `&lang=en|ru|uk`;
  `&vp=390x844|360x780|412x915|320x568`; `&panel=0` (hide the DEV pill); `&reset=1` (wipe the scenario's storage).
- iOS/Android show a PIN number pad; desktop shows an OTP input. Telegram's MainButton is the fake
  bottom bar: `[data-tma-mock-button=main]`, with `data-active="true|false"`.
- Mock data lives in `src/dev/mock/` (`scenarios.ts`, `fixtures.ts`, `handlers.ts`). A console
  warning `[mock] No mock for …` means: add a handler there. Never point mock mode at a real API.
- `window.__GASLESS_MOCK__` in the page: `{ scenario, pin, addresses: { wallet, contacts[], deposit, bank } }`.

## Ports and caches (do not clash with others)
- Always pass your own `DEV_PORT`. Each port gets its own deps cache `node_modules/.vite-<port>`;
  two servers on the default cache re-optimise each other and give white pages.
- Reserved: 5173 (owner `dev`), 5180 (`dev:mock` default), 5190 (`test:e2e`), 5191 (`ui:score`),
  5300+ (branch hub). Ask the coordinator for a range if you share a machine; never kill a server
  you did not start (`npm run doctor` shows who owns each port).
- `vite` (non-mock modes) rewrites `public/RELEASE`; run `git checkout public/RELEASE` before committing.

## Screenshots
Use Playwright (`npx playwright install chromium firefox` once). Pattern:
```ts
await page.goto(`http://localhost:${port}/?scenario=funded&theme=dark&platform=ios&panel=0&reset=1`)
// unlock: e2e/helpers.ts enterPin(page); MainButton: clickMain(page, 'Send', done)
await page.screenshot({ path: `${dir}/home-dark.png` })
```
- Reuse `e2e/helpers.ts` (`openScenario`, `enterPin`, `clickMain`, `shot`). Navigate inside the app
  (clicks or `goInApp` from `e2e/ui-score/screens.ts`); a `page.goto` reloads and asks for the PIN again.
- Use `reducedMotion: 'reduce'` for stable end states. Write screenshots to your scratchpad, not the repo.
- Smoke tests: `E2E_PORT=<port> npm run test:e2e` (Chromium + Firefox, light + dark). It starts its
  own server and fails if the port is taken; `E2E_REUSE=1` reuses a mock server you started there.
- `&latency=fixed` makes mock latency constant (stable screenshots; ui:score uses it).

## Preview many branches
`npm run preview:branches` (or `-- ui/send ui/social --port=<base>`): one index page with every
branch's mock server, status and last commit. Branches must contain `src/dev/mock` (merge `dx/preview`).

## White page / weird dev errors
`npm run doctor` (`-- --fix` clears idle stale caches). The dev overlay names the failing module.
Usual causes: tracking protection or an ad blocker blocking `analytics`/`posthog` URLs (turn it off
for localhost), a shared deps cache (use `DEV_PORT`), a dependency re-optimisation (reload).

## UI score
Rubric: `docs/design/system/UI-SCORE.md` (target: every variant ≥ 90). Harness: `npm run ui:score`
(`-- --quick` = light/dark × iOS × 390; `-- --screens=home,send`; `UI_SCORE_PORT=<port>`).
It writes PNGs and `test-results/ui-score/<time>/manifest.json` with the automatic deductions.
Add screens/states by appending to `SCREENS` in `e2e/ui-score/screens.ts` (`expectedConsoleErrors`
for errors a state logs on purpose, e.g. the network-down scenario). It exits 1 if any capture failed.

### The loop (at most 5 rounds)
1. **Capture**: `npm run ui:score -- --screens=<the screens you changed>`.
2. **Look** yourself at the PNGs (Read tool) and the manifest deductions. Fix obvious bugs first
   (white screen, console errors, overflow) and capture again.
3. **Judge**: spawn **two independent Opus agents in parallel**. Give each only: the rubric path,
   the manifest path, the PNG paths for one screen, the Walt reference frames
   (`docs/design/references/walt/frames/`, plus `docs/design/references/*.png`), and the output
   schema below. Do **not** give them the code, your opinion, or the other judge's answer.
   They must not be the agent that built the screen.
4. **Score** each variant: `min(judgeA.total, judgeB.total) + autoPoints` (autoPoints ≤ 0;
   `failed: true` in the manifest fails the variant outright).
5. **Fix** the `top_fixes` of the lowest-scoring variant, then go to 1.
6. Stop when every variant is ≥ 90, or after round 5: report the screen with the judges' reasons.
   Append each round to `docs/design/screens/scores/<screen>.json` (format in `docs/design/screens/scores/README.md`)
   and put the before/after table in the PR or report. Never fake or round up scores.

### Judge prompt (copy, fill the paths)
> You are an independent UI judge. Score the screen from screenshots only, against the rubric at
> `<repo>/docs/design/system/UI-SCORE.md`, comparing with the Walt references in `<repo>/docs/design/references/`.
> Screenshots (one per variant): `<png paths>`. Automatic findings already measured (do not
> re-deduct them, but you may mention them): `<deductions from the manifest>`.
> Score every variant separately. Above 95 you must name what would still make it better.
> Answer with JSON only, matching this schema: `<schema below>`.

### Judge output schema (JSON)
```json
{
  "screen": "home",
  "judge": "A",
  "variants": [
    {
      "variant": "light-ios-390",
      "png": "/abs/path/light-ios-390.png",
      "scores": {
        "clarity": 0, "walt": 0, "telegram": 0, "hierarchy": 0, "spacing": 0,
        "states": 0, "copy": 0, "a11y": 0, "delight": 0, "trust": 0
      },
      "total": 0,
      "top_fixes": ["most important fix, concrete and visible", "second", "third"],
      "notes": "optional, one or two sentences"
    }
  ]
}
```
Maxima: clarity 15, walt 15, telegram 10, hierarchy 12, spacing 10, states 10, copy 8, a11y 8,
delight 7, trust 5 (sum 100). `total` = sum of `scores`. `top_fixes` has exactly 3 items.
