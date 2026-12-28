# 2026-12-27, claude, nightturn-discover-plus-menu

Brief: reading-app-attempts/NIGHTTURN-DISCOVER-PLUS-MENU-2026-12-27.md

## Goal
One bigger plus beside each cover on Discover that opens Want, Star and Read.

## Did
- `components/FoundRow.tsx`: the Want and Start round buttons became one 56pt plus. `ActionMenu` in `components/Menu.tsx` opens the list, in the app's one menu style.
- Read finishes the book today (`lib/library.ts`). Star is `meta.starred`, set by `starBook` in `lib/db/write.ts`, shown by the title on Discover and on the book page.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 976 after.

## Decisions
- The star lives in the book's `meta`: no migration, and it goes with backups and iCloud.
- Starring a book not on a shelf puts it on Want to Read, since a star needs a book to sit on.
- A book already on a shelf: its own shelf's line opens the book, as the button did. A book being read gets a fourth line, Reading, for that.

## Open items
- Start reading is no longer on the row; it is on the book's sheet.
- Not run on a phone.
