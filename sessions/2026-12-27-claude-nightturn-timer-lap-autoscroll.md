# 2026-12-27, claude, nightturn-timer-lap-autoscroll

Brief: reading-app-attempts/NIGHTTURN-TIMER-LAP-AUTOSCROLL-2026-12-27.md

## Goal
The newest lap should be in view right after tapping Lap.

## Did
- Reproduced on main in the web preview: new laps are hidden from lap 6 at 390x844 and lap 4 at 375x667.
- Cause: the list runs newest first, and FlashList's default `maintainVisibleContentPosition` holds the old rows in place. iOS does this without a limit (read in the source), which explains Jonah seeing it at lap 2.
- Fix in `screens/Timer.tsx`: that is off for the lap list, and the list scrolls to the top when a lap is added.
- `tests/timer-lap-scroll.test.ts`: 6 tests, 5 fail on the old code.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 967 after.
- PR #56 opened to main, with before and after pictures.

## Decisions
- Only a new lap scrolls the list. Pause, resume, undo and the clock do not.

## Open items
- Not seen on a phone. Check: start a timer, tap Lap twice.
- PRs 51 to 55 went into `release/1.0.1`; #56 targets main as briefed and merges into either without conflicts.

## Pointers
- PR #56; pictures on `overnight/pr-screenshots-timer-lap-autoscroll-2026-12-27`.
