# 2026-12-28, claude, nightturn-library-swipe-actions

Brief: reading-app-attempts/NIGHTTURN-LIBRARY-SWIPE-ACTIONS-2026-12-28.md

## Goal
Swipe a book left on the Books list for Edit and Delete, like Mail.

## Did
- `components/SwipeRow.tsx` (new) around each list row in `screens/Books.tsx`, on gesture-handler's ReanimatedSwipeable.
- Edit opens `/edit-book/<id>`; Delete goes through the existing `confirmRemove`.
- `tests/library-swipe.test.ts`: 19 tests on the real screen and a test database.
- Checks: typecheck clean; Jest 78 suites / 998 tests before, 79 / 1017 after.

## Decisions
- No full-swipe delete. One open row at a time; tapping another book only closes it.
- A book with the timer running offers Edit only, as the hold menu does.
- The covers grid has no swipe; hold still works there.

## Open items
- Not seen on a phone: check swipe against scrolling, and against hold.
