# 2026-12-27, claude, nightturn-goals-new-year

Brief: reading-app-attempts/NIGHTTURN-GOALS-NEW-YEAR-2026-12-27.md

## Goal
When the year turns, ask for a new books goal instead of carrying the old one over.

## Did
- Reproduced on main in the web preview with the clock moved: a goal of 12 set Dec 30, 2026 shows as "Goals set" and "your 2027 goal" on Jan 2, 2027. The finished counts already started at 0.
- Cause: the saved goal had no year. It now carries `year`, and `last` (the goal before it).
- In a new year Goals opens by itself once, over a tab only, with last year's number ready. After that the question waits in Goals, on Tonight and on Progress, Books.
- Setting the new goal makes last year the comparison year, unless the reader set or switched off their own.
- `tests/goals-new-year.test.ts`: 22 tests. Four existing tests now state the goal's year.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 983 after, and the same with the clock at Jan 2, 2027.

## Decisions
- A goal with no year (saved by 1.0.0) counts as 2026's. Worked out when read, never written back, so it cannot overwrite a newer goal through iCloud.
- Year and goal are one record, so sync cannot pair one device's goal with another's year.
- Pages a night can be saved without answering the yearly question.

## Open items
- Not seen on a phone.
- A device still on 1.0.0 saves goals without a year, so a 2027 goal set there is asked about again on an updated one.
- PRs 51 to 55 went into `release/1.0.1`; this targets main as briefed.

## Pointers
- Pictures on `overnight/pr-screenshots-goals-new-year-2026-12-27`.
