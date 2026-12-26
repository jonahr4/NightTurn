# 2026-12-26, claude, nightturn-analytics-ideas

Brief: reading-app-attempts/NIGHTTURN-ANALYTICS-IDEAS-2026-12-26.md

## Goal
One ideas doc: how to learn how people use the app without weakening its privacy promise. No code.

## Did
- Read the privacy docs, the listing, the Connect guide, `app.json`, Settings, `site/privacy.html`, `docs/sync.md` and the SQLite schema.
- Read Apple's current pages on App Analytics and App Privacy (linked at the end of the doc).
- Drafted `appstore/ANALYTICS-IDEAS.md`: four options, a recommendation, and the decision left to Jonah.
- Checks: typecheck clean; Jest 75 suites / 961 tests before and after.

## Decisions
- Placed beside `appstore/PRIVACY.md`: `docs/` holds the design and sync specs, while the privacy answers and listing it discusses are in `appstore/`.
- Opt-in counters: told Jonah to plan on losing "Data Not Collected". Apple's Product Improvement Programs exception may apply, marked uncertain.

## Open items
- Jonah: is "no analytics" permanent, or tradeable for opt-in feature counts?
- Uncertain, marked in the doc: whether CloudKit Console's active users figure covers a private-database app; whether a host can guarantee no IP logs.
- No bot GitHub account on the mini: commits use the agent identity, but the push and PR go through the `jonahr4` login.

## Pointers
- PR: https://github.com/jonahr4/NightTurn/pull/50
