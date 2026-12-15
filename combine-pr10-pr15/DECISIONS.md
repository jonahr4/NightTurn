# PR #10 + PR #15 combine: decisions for Jonah (Dec 14, 2026)

**Phase 1 only. No code is merged here.** PR #10 (`overnight/goals-pace`) and PR #15 (`overnight/discover-sections`) are untouched. This branch is based on PR #15 and holds only this document and the screenshots. Nothing is lost until you pick.

Your defaults: the "within reach" look for the Books tab stays from PR #15; for most other overlaps PR #10 wins.

Screenshots: web preview of each branch's own head, same seed, today (Dec 14), 390 px wide. Left is PR #10, right is PR #15.

## Where they really overlap

Only two files are touched by both: `screens/progress/BooksView.tsx` and `lib/insights.ts` (the `milestones()` function). They do merge-conflict there. Everything else is one PR or the other.

## Decisions

### 1. "Within reach" on the Books tab: PR #15 cards vs PR #10 bars
![within reach](shots/01-within-reach-side-by-side.png)
- **PR #10**: plain rows. Title, "25 to go" on the right, a thin bar of where you are against the mark, and a line like "75 of 100 pages so far".
- **PR #15**: each mark is a card with the book cover (tap opens the book), "25 pages to go", and a bar running from the last mark you passed. Pages and hours get an icon.
- **Your default: PR #15. My pick: PR #15.**
- Cost: the two PRs give the `Milestone` type different fields (PR #15: kind, need, goal, from, at, to; PR #10: title, current, target, of, left). Keeping PR #15 means dropping PR #10's version of the type, its `Reach` row in `GoalParts.tsx` (dead code afterward), and adapting PR #10's `tests/milestones.test.ts`, which asserts those fields. You lose PR #10's "75 of 100 pages so far" absolute line. Nothing user-visible breaks.
- Small catch: PR #15's bar runs from the last mark, so Red Rising (page 286 of 380, 75% mark at 285) shows an almost empty bar for "94 pages to go". That is honest but can read as no progress.

### 2. Section heading and note above those cards
Same screenshot. PR #10: "The nearest marks, closest first. Each bar fills toward its mark." PR #15: "The next marks, nearest first. Bars run from the last mark you passed."
- **Default: follows decision 1. Pick: PR #15's note**, since it describes PR #15's bars correctly. PR #10's note would be wrong for them.

### 3. Tonight "Next up" wording (hidden overlap)
![tonight](shots/04-tonight-side-by-side.png)
PR #10 rewrote the one-line `text` that Tonight shows: "25 more pages until 100 pages logged" (and "3h 35m more timed reading until 5 hours on the clock"). PR #15 keeps the old "25 pages to 100 pages logged". Tonight's layout differences in the picture (the panel around "Right now") are PR #15 only, no conflict.
- **Default: PR #10. My pick: PR #10 wording**, reads as a sentence. Low stakes. Needs `tests/stats.test.ts` kept as PR #10 has it.

### 4. Top of the Books tab: spine shelf, goal strip, the 2020 benchmark
![books tab](shots/02-books-tab-full-side-by-side.png)
- **PR #10**: "2026 shelf", one spine per book of your yearly goal (a dozen with no goal), then a tappable "Set a goal for 2026" strip. "Reading like 2020", the 50-spine shelf, the "Matching 2020 takes about 57 pages" panel and the "Change what you are measuring against" link are gone. The benchmark is off until you set one.
- **PR #15**: unchanged old top: "Reading like 2020", 50 spines, the matching panel, the benchmark link.
- **Default: PR #10. My pick: PR #10.**
- **Flag (visible change for you):** with your real seed, PR #15 shows the 2020 comparison today; PR #10 hides it until you turn it on from the Goals sheet or Settings. That is what PR #10 intends, but you should know before picking. Also main's PR #18 already made the benchmark optional in Settings, so PR #10 overlaps main there too (see 6).

### 5. The Goals section on the Books tab
![goals sheet](shots/03-pr10-goals-sheet.png)
- **PR #10**: the old "Goals" section is removed from the Books tab. Goals live in a sheet behind a Goals pill on every Progress view, with one-tap 12/24/30/52 chips, pace wording, and Options.
- **PR #15**: leaves the old "Goals / Set a goal" section where it was (visible in the full Books shot, right side).
- **Default: PR #10. My pick: PR #10.** No lost feature: pages-a-night is still set in the sheet's Options. The pill needs PR #10's `Progress.tsx` changes, which PR #15 does not touch.

### 6. Not an overlap, but it affects phase 2: both PRs are behind main
Main has moved about 190 files since both branched. Merge-test against main: **PR #15 merges clean; PR #10 conflicts in 4 files** (`lib/trends.ts`, `screens/Benchmark.tsx`, `screens/Settings.tsx`, `screens/progress/BooksView.tsx`), mostly from main's custom-appearance PR (#18) and its optional benchmark.
- **My pick:** in phase 2, bring main into the combined branch first and resolve PR #10's four conflicts there, then do the combine. Say if you would rather rebase PR #10 on its own first.

### 7. Carried over unchanged (no choice needed)
- PR #15 only: Tonight "Right now" panel and pull quote, Discover section labels.
- PR #10 only: `lib/goals.ts` yearly pacing, `lib/benchmark.ts`, Goals sheet, pace bar, Settings and Benchmark copy, `scripts/appstore-screenshots.mjs` wait text.

## Phase 2 plan (after your picks)
Merge main in, merge PR #10 into this branch, resolve the two conflicting files per your picks, run typecheck and Jest, and re-shoot before/after. Nothing is closed or merged until you say so.
