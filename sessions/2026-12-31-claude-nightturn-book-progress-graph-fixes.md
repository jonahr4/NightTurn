# 2026-12-31, claude, nightturn-book-progress-graph-fixes

Read first: sessions/2026-12-29-claude-nightturn-book-progress-graph.md

## Goal
Jonah's graph comment on PR #73: the book page first, then the Speed graphs on Progress.

## Did
- `lib/axis.ts`: round steps, day ticks, touch areas. `components/charts.tsx` draws from it.
- `lib/bookProgress.ts`: starts the day before the first session, ends at the expected finish. `speedPoints` places sessions for both speed graphs. The coverage numbers are gone.
- `finishBasis` in `lib/insights.ts`: the words for a tapped dotted line, from the existing forecast.
- `SessionPoint`: accent rule always, cover optional.

## Decisions
- A session sits where it began, not where it ended. That is what puts a first session on the 0% line.
- Figures at every 20%, lines at every 10%, so none touch.
- The axis says Start and Finish, no dates.
- Past about 115 days the plain ticks become weekly, or they would merge. Days read keep theirs.

## Open items
- Not tried on a real phone.
