# 2026-12-28, claude, nightturn-quick-picks-percent

Briefs: reading-app-attempts/NIGHTTURN-QUICK-PICKS-PERCENT-2026-12-28.md, then nightturn-quick-picks-review-2026-12-28.md

## Goal
First: every quick pick on "Where did you stop?" also shows a percent. After Jonah's review: pages or percent, by how the reader laps, never both.

## Did
- Rebased PR #63 onto `release/1.0.1`, which had gained percent laps (#59, through #71). Its Stop screen already follows Jonah's rule, so the added percentage is gone and `screens/Stop.tsx` matches the base.
- Dropped the two commits carried from #56; the fix reached the base through #70.
- `tests/stop-picks-unit.test.ts`: 5 tests that draw the screen and hold the rule.
- `percentOf` divided first, so some exact percents read one short (page 58 of 200 read 28%). Fixed, with 2 tests.
- Checks: typecheck clean; Jest 86 suites / 1071 tests.

## Open items
- Not seen on a phone.
- The line under "Stopped on" still gives the other unit ("79% of 380 pages"), as in 1.0.0. Jonah's call.

## Pointers
- Branch `overnight/quick-picks-percent-2026-12-28`; pictures on `overnight/pr-screenshots-quick-picks-review-2026-12-28`.
