# 2026-12-25, claude, nightturn-e2e-failures

Brief: reading-app-attempts/NIGHTTURN-E2E-FAILURES-2026-12-25.md
Read first: `sessions/2026-12-24-claude-nightturn-maestro-revamp.md` (agent-context)

## Goal
Find and fix why import-backup, shelf-sort-filter and badges fail in the End to end run on main.

## Did
- Reproducing: read the reports from runs 51733063445 and 51809041890 (view hierarchy, screenshots). No emulator on the mini, so the bugs were reproduced as Jest tests that fail on main.
- Root cause 1 (import-backup, shelf-sort-filter): commit b214d72 added the "Get your Goodreads export" row between the import buttons and the result message, so on the 320x640 emulator the message landed below the fold.
- Root cause 2 (badges, separate): the badge sheet's words fade in with Reanimated, and on Android that sometimes never runs. Intermittent: same commit passed at 12:36 AM and failed at 10:43 AM.
- Fix 1: `screens/SettingsData.tsx` shows what an import or export said right under the row pressed.
- Fix 2: `screens/Badge.tsx` has no entrance animation on Android; iOS keeps its own.
- PR #49 opened. First End to end run on the branch (51841663582): import-backup and badges pass; shelf-sort-filter got past its import and failed later, at "Under 300 pages". The video shows the filter choices opening as a blank gap: root cause 2 again, outside a sheet.
- Fix 3: `components/entrance.ts` (no entrance animation on Android), used by the badge sheet, `OptionList` and the Books panel.
- Second End to end run (51845782072): all 12 flows pass. A further run on the final commit is reported on PR #49.
- Checks: typecheck clean; Jest 73 suites / 949 tests before, 75 / 961 after.

## Decisions
- No Maestro flow file changed: every assertion was right.

## Open items
- The same entrance animations are still used in the session recap, History, the timer, the Progress pager and Spines. They could go missing on Android the same way; not touched, since their flows pass.
- `Menu.tsx` keeps its own copy of the Android check; it could use `entrance()`.
- Why Reanimated 4.7.1 drops the animation was not traced.

## Pointers
- PR #49; screenshots on `overnight/pr-screenshots-e2e-failures-2026-12-25`.
