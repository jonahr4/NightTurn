# 2026-12-28, claude, nightturn-library-swipe-actions

Brief: reading-app-attempts/NIGHTTURN-LIBRARY-SWIPE-ACTIONS-2026-12-28.md

## Goal
Swipe a book left on the Books list for Edit and Delete, like Mail.

## Did
- `components/SwipeRow.tsx` (new) around each list row in `screens/Books.tsx`, on gesture-handler's ReanimatedSwipeable.
- Edit opens `/edit-book/<id>`; Delete goes through the existing `confirmRemove`.
- `tests/library-swipe.test.ts`: 20 tests on the real screen and a test database.
- The PR's base was changed to release/1.0.1 after opening, so the branch was moved onto it; the row's new series link follows the swipe rules too.
- Checks: typecheck clean; Jest 82 suites / 1027 tests before, 83 / 1047 after (on release/1.0.1).

## Decisions
- No full-swipe delete. One open row at a time; tapping another book only closes it.
- A book with the timer running offers Edit only, as the hold menu does.
- The covers grid has no swipe; hold still works there.

## Open items
- Not seen on a phone: check swipe against scrolling, and against hold.
