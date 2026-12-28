# 2026-12-26, claude, nightturn-speed-dot-cover

Brief: reading-app-attempts/NIGHTTURN-SPEED-DOT-COVER-2026-12-26.md

## Goal
Show the book's cover beside the tapped session under both Speed tab charts.

## Did
- Confirmed the current rendering: both charts in `screens/progress/Speed.tsx` render `components/SessionPoint.tsx`, a `Row` with text only and no `leading`.
- `SessionPoint` passes `<Cover book={book} size="m" />` as the Row's `leading`, as History does. No book found: no cover, words as before.
- New `tests/session-point-cover.test.ts` (4 tests); the cover test fails on the old code.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 965 after.
- Before and after shots of both charts from the web preview, with the App Store demo library.
- Opened PR #53 to main, with the shots in its first comment. Not merged; Jonah reviews.

## Open items
- No Maestro flow opens the Speed tab, so tapping a dot is not covered end to end. Not checked on a phone.

## Pointers
- Branch `overnight/speed-dot-cover-2026-12-26`; screenshots on `overnight/pr-screenshots-speed-dot-cover-2026-12-26`.
