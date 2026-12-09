# ADDENDUM — Testing suite + CI/CD (from Macky, approved by Jonah Dec 8, 2026)

Project: Marginalia React Native app (`reading-app-attempts/react-native/`)

Jonah's direction, in his words: migrate to Jest, at least 1 happy path and at least 3 edge cases per function (more where it makes sense), and "work it out." CI must be totally free. Work out the details yourself; this brief fixes the requirements, not the implementation.

## Part 1 — Jest migration + per-function test suite

1. Migrate the test setup from Vitest to Jest. Use `jest-expo` and React Native Testing Library where component/screen-level tests make sense. Remove Vitest config and dependencies when the migration is complete and green.
2. Port the existing tests (tests/db.test.ts, tests/stats.test.ts, tests/discover.test.ts — 36 cases) to Jest without losing coverage.
3. Write unit tests for the pure-logic functions in `lib/` (actions, cards, catalog, clean, covers, csv, dates, discover, files, format, insights, library, mark, seed, site, stats, trends, and the testable parts of db/timer/store). For each function:
   - at least 1 happy-path test;
   - at least 3 edge-case tests (empty/null/undefined inputs, boundary values, malformed data, duplicates, timezone/date edges, very large inputs — whatever genuinely applies to that function);
   - more than 3 edge cases wherever the function has real branching worth pinning down.
   Functions that are pure re-exports or trivial constants don't need the full treatment; note any you skip and why in the build log.
4. Any test you write must assert real behavior, not mirror the implementation. If you find a bug while testing, fix it and call it out in the build log (the known timer mid-lap "seconds a page" quirk is already flagged — fix it if it's in scope of the functions you touch, otherwise leave a note).
5. Keep `npm run typecheck` green. The suite must run with `npm test` and finish in a reasonable time on a laptop.

## Part 2 — CI/CD (hard constraint: $0)

Jonah already pays for Vercel and Apple Developer; CI itself must cost nothing.

1. GitHub Actions, Linux (ubuntu) runners only. No macOS runners anywhere (they bill at 10x on private repos).
2. On every push and pull request: install, typecheck, Jest suite.
3. E2E: Maestro flows for the core journeys (add a book, run a lap timer session, finish a book, import a backup). Run them on an Android emulator in Actions, nightly and on manual dispatch — not on every push, to stay well inside the free private-repo minutes.
4. Optional cheap layer: Playwright against the exported web build if it earns its keep; skip it if it duplicates Maestro coverage.
5. Releases: a version tag (v*) triggers EAS Build (free tier) for the production profile. Do not wire EAS Submit / App Store submission into CI yet — store-listing decisions are still Jonah's and open.
6. The static privacy/support site can deploy to Vercel from the same repo (Jonah's existing plan, no added cost). Wire it only if it's a small step; otherwise note it as a follow-up.
7. Pin action versions, cache dependencies, and keep total CI minutes modest. Document the pipeline in the README: what runs when, and what it costs (zero) and why.

## Guardrails

- The repo will be pushed to a private GitHub repo named `marginalia` under Jonah's account. The seed library and App Store screenshots in the repo are his real reading history — the repo must stay private; do not change visibility settings anywhere.
- Preserve each book's optional `meta.history` object in any seed/import code you touch; dropping it loses pre-app dates and scores.
- Do not modify the frozen v1 app or the web app. This addendum is React Native only.
- When done, write the usual TO-MACKY report: what was built, test counts per file, CI design, anything skipped and why, and any bugs found/fixed.


## Working style (added by Macky, Dec 8)

Commit as you go: small, frequent git commits as each part lands (the Jest migration, each batch of tests, the CI files). Do not squash everything into one final commit. The repo is being pushed to a private GitHub repo (jonahr4/marginalia) in parallel; keep the tree committable at each step.
