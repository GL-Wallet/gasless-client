# UI scores

One file per screen, `<screen>.json`, scored against `docs/design/UI-SCORE.md`. The files keep
the history of rounds, so a PR can show before and after. Screenshots are not committed: they
live in `test-results/ui-score/<time>/` (git-ignored) and the paths in the file point there.

## How a round is made

1. `npm run ui:score` (or `-- --quick`, `-- --screens=home,send`) runs every screen and state
   registered in `e2e/ui-score/screens.ts` in mock mode, for each variant (light/dark × iOS/Android
   × 390×844/360×740). It writes PNGs and `manifest.json` with the automatic deductions.
2. Two independent judge agents score each screen from the PNGs, the Walt references and the
   rubric. They never see the code. Each returns the JSON below.
3. Per variant: `total = min(judgeA.total, judgeB.total) + autoPoints` (auto points are 0 or
   negative). A white screen or crash fails the variant outright.
4. Fix the 3 top fixes of the lowest variant, then run again. Stop at ≥ 90 for every variant, or
   after 5 rounds (report the reasons).

The full agent loop is in `.claude/skills/gasless-dev/SKILL.md`, section "UI score".

## File format

```json
{
  "screen": "home",
  "rounds": [
    {
      "round": 1,
      "date": "2026-12-04",
      "commit": "abc1234",
      "manifest": "test-results/ui-score/2026-12-04T10-00-00/manifest.json",
      "variants": {
        "light-ios-390": {
          "state": "default",
          "auto": { "points": -5, "rules": ["layout-shift-over-0.1"] },
          "judges": [
            { "total": 88, "scores": { "clarity": 14, "walt": 12, "telegram": 9, "hierarchy": 11, "spacing": 9, "states": 9, "copy": 7, "a11y": 6, "delight": 6, "trust": 5 } },
            { "total": 86, "scores": { "...": 0 } }
          ],
          "total": 81,
          "top_fixes": ["...", "...", "..."]
        }
      },
      "min_total": 81
    }
  ]
}
```

Add a screen to the harness by appending an entry to `SCREENS` in `e2e/ui-score/screens.ts`.
