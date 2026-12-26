# 2026-12-26, claude, nightturn-notes-sessions-separators

Brief: reading-app-attempts/NIGHTTURN-NOTES-SESSIONS-SEPARATORS-2026-12-26.md

## Goal
Give every note, quote and History session its own accent line on the left, so each reads as a separate block.

## Did
- Confirmed the current rendering on main a1ac7cd: quotes had the rule, plain notes and History sessions did not.
- `components/rule.ts` (new): the quote's existing rule as one shared style. `NoteRow` uses it for notes and quotes; History's `SessionRow` uses it on the left of the row.
- Session detail gets it through `NoteRow`. Its laps already have hairlines between them, so they are unchanged.
- Checks: typecheck clean; Jest 75 suites / 961 tests before, 76 / 964 after (`tests/left-rule.test.ts`).
- Before and after pictures taken from the web preview with demo data.

## Decisions
- Notes get the same rule as quotes, not a lighter one. Serif text already tells quotes apart.
- Not pushed and no PR opened: the brief says never as Jonah, and the only GitHub login on the mini is `jonahr4`.

## Open items
- Push the branch and open the PR. End to end has not run on this change; it starts by itself on a PR into main.
- The short session list on the book page ("Your time in this book") has no rule; the brief covered History only.
- The rule takes 14 points of width, so a long line in a session row can wrap sooner.

## Pointers
- Branches (local): `overnight/notes-sessions-separators-2026-12-26`, `overnight/pr-screenshots-notes-sessions-separators-2026-12-26`.
