# 2026-12-29, claude, nightturn-book-progress-graph

Brief: reading-app-attempts/nightturn-book-progress-graph-2026-12-29.md

## Goal
Percent marks on a book's speed graph, and a Speed | Progress control with a new progress graph.

## Did
- `lib/bookProgress.ts`: one entry per day read, from logged sessions only. Date range, percent, pages covered.
- `components/BookGraph.tsx`: the section on the book page, moved out of `screens/Book.tsx`.
- `components/charts.tsx`: `percents` on `LineChart`, and `ProgressChart`.
- `tests/book-progress.test.ts`, `tests/book-graph.test.ts`.

## Decisions
- No page count: Progress stays selectable and asks for the pages. Speed then shows no percents.
- Start date is the first session. The app stores no start date, and `added` can be long before it.
- The line between dots is level over unread days, so it claims no progress there.

## Open items
- Not tried on a real phone.
- The Progress tab's own "Speed through" chart has no percent marks. One prop turns them on.
