# 2026-12-28, claude, nightturn-review-prompt

Brief: reading-app-attempts/NIGHTTURN-REVIEW-PROMPT-2026-12-28.md

## Goal
Ask for an App Store review a few times at most, only after a good moment.

## Did
- `lib/review.ts` holds the rules, `lib/askReview.ts` shows Apple's prompt (`expo-store-review`), called only from Done on Logged and You finished it.
- Settings has an App Store reviews section with "Don't ask me again".
- `tests/review-prompt.test.ts`: 22 tests. Checks: typecheck clean; Jest on `release/1.0.1` 82 suites / 1027 tests before, 83 / 1049 after.
- PR #66. Built from `main` as briefed, then rebased when the PR was moved to `release/1.0.1`.
- iPhone simulator: Apple's prompt appears after finishing a book, and not with the switch on.

## Decisions
- Three asks, 120 days apart, none a year after the first. Apple never tells the app about a review or a no, and prompts a reviewer again only after more than 365 days, so stopping at a year is what makes "never again after a review" hold.
- The count is in `sync_state`, because the settings table syncs to iCloud and is exported.

## Open items
- Apple shows nothing in TestFlight, so the prompt can't be seen there.
- No "Rate NightTurn" link in Settings; it was not asked for.
