# 2026-12-26, claude, nightturn-author-tap

Brief: reading-app-attempts/NIGHTTURN-AUTHOR-TAP-2026-12-26.md

## Goal
On a book's page, tap the author's name to see that author's books in Discover.

## Did
- Confirmed on main (a1ac7cd): the name is plain text; "Find more by" already opens Discover's "By {name}" list.
- `screens/Book.tsx`: the name is an accent-colored link when the book has an Open Library author key, sharing one handler with the button. Plain text otherwise.
- `tests/author-link.test.ts` (new); its two link tests fail on the old screen.
- `.maestro/discover.yaml`: taps the author on Golden Son's page and waits for the "By Pierce Brown" list. Not yet run: no emulator on the mini.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 966 after. `clean.test.ts` failed once in a full run while the mini was heavily loaded, then passed alone and in four more full runs. Cause not found.
- Web preview: the name and the button list the same books, and tapping again after going back works.

## Decisions
- "Find more by" stays, per the brief. With several authors the whole line opens the first one, like the button.
- With no series line under the author, the page-count line's touch area is trimmed at the top so it does not cover the name.

## Open items
- End to end on GitHub Actions, and a tap on a real iPhone.
