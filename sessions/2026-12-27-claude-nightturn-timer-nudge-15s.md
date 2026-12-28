# 2026-12-27, claude, nightturn-timer-nudge-15s

Brief: reading-app-attempts/NIGHTTURN-TIMER-NUDGE-15S-2026-12-27.md

## Goal
Correct the running lap's time by 15 seconds either way without stopping.

## Did
- Checked on main 74700ee: lap time comes from `accumMs` plus the time since `runningSince`; nothing adjusted it.
- `nudgeLap` in `lib/timer.ts` and `lib/actions.ts`; -15s and +15s buttons beside the clock in `screens/Timer.tsx`.
- 11 new tests in `tests/timer-actions.test.ts`.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 75 / 972 after. Web preview at 390, 375 and 320 wide.

## Decisions
- The buttons are laid over the clock's row, so the clock's size and place do not change.
- From an hour on, the digits fill the row on a phone, so the buttons move up to the corners above them.

## Open items
- Not seen on a phone.
- Conflicts in `screens/Timer.tsx` with the clock faces PR (#58) and the percent laps PR (#59). With #58, the buttons also need a place beside the Dial and Hybrid rings.

## Pointers
- Pictures on `overnight/pr-screenshots-timer-nudge-15s-2026-12-27`.
