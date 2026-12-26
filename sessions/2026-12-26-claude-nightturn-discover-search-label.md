# 2026-12-26, claude, nightturn-discover-search-label

Brief: reading-app-attempts/NIGHTTURN-DISCOVER-SEARCH-LABEL-2026-12-26.md

## Goal
Remove the "Search Open Library" label above Discover's search field, so it sits level with the Books search.

## Did
- Confirmed the header on main (a1ac7cd): PageTitle, then a `Field` that always draws its label. Baseline: typecheck clean, Jest 75 suites / 961 tests.
- `Field` (components/controls.tsx) got an optional `labelHidden`; Discover sets it. The label stays as the input's accessibility label.
- Measured in the web preview (390 and 440 wide): Discover's field top was 186, now 163. Books' search box top is 163, both 48 high. Level, so no other header change.
- Checks: typecheck clean; Jest 76 suites / 963 tests after (`tests/field-label.test.ts` is new).
- PR #51 opened. The End to end result is posted there.

## Pointers
- PR #51; screenshots on `overnight/pr-screenshots-discover-search-label-2026-12-26`.
