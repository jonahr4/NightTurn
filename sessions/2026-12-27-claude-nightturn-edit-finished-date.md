# 2026-12-27, claude, nightturn-edit-finished-date

Brief: reading-app-attempts/NIGHTTURN-EDIT-FINISHED-DATE-2026-12-27.md

## Goal
Let Jonah change the date a book was finished, or explain how if he already can.

## Did
- Checked on main in the web preview: book page, Edit details, "Finished on", Save changes. It already works for books on Read, and the new date survives a reload.
- Found one gap: a book with a finish date that is not on Read (a backup can bring one in) shows the date on its page but had no field.
- Fix in `screens/EditBook.tsx`: the field shows, and saves, whenever the book is on Read or has a finish date.
- `tests/edit-finished-date.test.ts`: 6 tests, 2 fail on the old code.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 967 after.

## Decisions
- No second editor.
- A book off Read with no finish date still has no field: moving it off Read clears the date, and that is unchanged.

## Open items
- Not seen on a phone. The web preview has no date picker, so a stand-in was used there (not committed).
- History lists reading sessions, so it keeps the day the last pages were logged.

## Pointers
- Pictures on `overnight/pr-screenshots-edit-finished-date-2026-12-27`.
