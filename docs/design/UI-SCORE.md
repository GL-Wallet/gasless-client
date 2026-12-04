# UI score: screenshot rubric, 0–100, target 90+

Every screen we ship is scored from screenshots, not from code. A screen counts as done only when **every captured variant scores 90 or more**, and no category is at 0.

## What gets captured
For each screen and each state (default, loading, empty, error, success, long text / ru-uk copy), capture:
- **Theme:** light and dark.
- **Platform:** iOS and Android.
- **Viewport:** 390×844, plus 360×740 as the small-phone check.

Mock data only; screenshots never contain real addresses or names. For flows, also capture a short video or a 3–5 frame strip, so motion can be judged.

## How it is judged
The judge is an independent Opus agent that did not build the screen, so it is never the builder. It sees:
1. the screenshot(s);
2. the matching Walt reference frames in `docs/design/references/walt/frames/`;
3. this rubric.

It returns JSON `{screen, variant, scores{...}, total, top_fixes[3]}`. Two judges score each screen and the lower total counts. Above 95, the judges must name what would still make it better (no free 100s).

## Rubric (weights sum to 100)
| # | Category | Pts | 90+ looks like |
|---|---|---|---|
| 1 | **Clarity of the job** | 15 | One obvious primary action. The user knows where they are and what to do in under 3 s. No "huh?" moment. |
| 2 | **Walt fidelity** | 15 | Same IA and flow pattern as the Walt reference (method hubs, amount-first, result screen, sheets). It feels like the same family, without copying artwork. |
| 3 | **Telegram-native look** | 10 | Telegram theme colours only, system font, TGUI cells and sections, native back and MainButton behaviour. Nothing looks like a web page. |
| 4 | **Visual hierarchy and typography** | 12 | Clear size and weight steps; the balance or amount is the hero; at most 3 text sizes per screen; tabular numbers. |
| 5 | **Spacing, alignment, rhythm** | 10 | 4/8 pt grid, consistent insets (16 pt), aligned edges, nothing cramped or floating, safe areas respected. |
| 6 | **States and feedback** | 10 | Loading uses a skeleton, not a spinner wall. Empty states have art and a CTA. Errors say what happened and what to do. Success is honest ("Sending…" until on chain). |
| 7 | **Copy** | 8 | Short, plain, verb-first CTAs. Fee shown honestly. ru/uk fit without truncation. No jargon (no "energy", "bandwidth" on main paths). |
| 8 | **Accessibility** | 8 | Contrast ≥ 4.5:1 for text and 3:1 for icons. Tap targets ≥ 44 pt. Not colour-only meaning. Labels on icon buttons. |
| 9 | **Delight and polish** | 7 | Illustration or sticker where Walt has one, purposeful motion (160 ms crossfade, spring check), number roll on amounts, no visual bugs. |
| 10 | **Trust and safety cues** | 5 | Recipient and amount confirmed clearly before signing, the network named, the seed and PIN screens calm and secure, no dark patterns. |

## Automatic deductions
These are measured by the harness, before the judges:
- −10 for horizontal overflow or clipped text in any variant;
- −10 for a tap target under 44 pt (−5 if under 40);
- −10 for any text contrast under 4.5:1;
- −15 for a console error on the screen;
- −20 for a white screen or a crash, which also fails the screen outright;
- −5 for a layout shift over 0.1 after first paint.

## The loop
1. Build.
2. Capture all variants.
3. Run the automatic checks.
4. Two judges score.
5. Fix the top 3 fixes from the lowest-scoring variant.
6. Repeat until every variant is ≥ 90, at most 5 rounds.

If a screen is still below 90 after 5 rounds, stop and report it with the judges' reasons. Don't fake it: the scores, the screenshots and the judge JSON go in the PR or report as proof.

Store results in `docs/design/scores/<screen>.json`, keeping a history of rounds. The report shows a table of screen × variant → score, before and after.
