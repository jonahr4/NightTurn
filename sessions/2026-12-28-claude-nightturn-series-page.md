# 2026-12-28 — claude — nightturn-series-page

Brief: reading-app-attempts/NIGHTTURN-SERIES-PAGE-2026-12-28.md

## Goal
Tap the series label on a book's page to open that series.

## Did
- New `/series?name=` screen: the series' books from every shelf, in order. The label on Book links to it.
- Typecheck clean; Jest 79 suites / 1007 tests (main: 78 / 998). New Maestro flow `series.yaml`.

## Decisions
- A page of its own, not a filtered Books list: Books shows one shelf at a time.
- Matches on the exact series name, the same as "More of..." on the book page.

## Open items
- Jonah: review, try the tap on a phone, merge.

## Pointers
- Branch overnight/series-page-2026-12-28; reading-app-attempts/series-page-2026-12-28/ (worktree, shots, tools)
