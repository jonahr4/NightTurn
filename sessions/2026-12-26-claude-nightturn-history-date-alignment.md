# 2026-12-26, claude, nightturn-history-date-alignment

Brief: reading-app-attempts/NIGHTTURN-HISTORY-DATE-ALIGNMENT-2026-12-26.md

## Goal
History session rows: the date starts level with the top of the cover.

## Did
- Reproduced on main in a web preview and measured. The date's box was already at the cover's top (both 8pt into the row), and so was the title's. Nothing centres it. Every branch on GitHub that has covers in History has the same top alignment, so it is not an older build either.
- Cause: the date figure is 30pt type in a 36pt line, with empty space above the digits (6.5pt on web, about 7.1pt in the iPhone's serif by Apple's font metrics). The digits start that far below the cover, which reads as floating toward the middle.
- Fix: `screens/History.tsx` lifts the date block 7pt. On web the digits went from 6.5pt below the cover's top to 0.5pt above it. Cover, title, pace and row heights did not move.
- One test added in `tests/history-cover.test.ts`; it fails on the old code.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 75 / 962 after.

## Decisions
- Lifted the block instead of shrinking the figure's line height: iOS can clip digits in a line shorter than the font.
- A fixed 7pt, for the default typeface at the default text size. Other typefaces and larger text land a few points off.

## Open items
- Not seen on an iPhone. If the date still looks centred there, something other than this code is drawing it.
- Conflicts in `screens/History.tsx` with `overnight/notes-sessions-separators-2026-12-26` (same lines). Keep both: that branch's rule on the outer view, `marginTop: -DATE_LEADING` on the date's view.

## Pointers
- Screenshots: `overnight/pr-screenshots-history-date-alignment-2026-12-26`.
