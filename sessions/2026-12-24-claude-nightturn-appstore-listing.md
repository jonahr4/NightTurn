# 2026-12-24, claude, nightturn-appstore-listing

Brief: reading-app-attempts/NIGHTTURN-APPSTORE-LISTING-2026-12-24.md

## Did
- Branch `overnight/appstore-listing` from `release/1.0.0` at b55c48a. PR #45 was already merged, so this builds on its draft 3.
- `appstore/LISTING.md`: final copy for every field, plus a set for the bare name.
- `appstore/CONNECT-GUIDE.md`: steps in dashboard order with the text to paste. `appstore/KEYWORDS.md`: research and sources.
- `appstore/REVIEW-NOTES.md`: rewritten (welcome screen, camera, iCloud, iPad) and walked through in the browser preview with an empty library.
- `scripts/appstore-listing-check.mjs`: checks the final copy, repeated keywords, the guide against the listing, and URLs with `--live`.

## Decisions (Jonah to confirm)
- Name "NightTurn: Reading Timer": the apps ranking for "reading timer" are small.
- Age rating 9+, not 4+: Open Library results have no adult filter.

## Open items
- No iPad screenshots, and Apple requires them because the app runs on iPad.
- jonahrothman.com has no MX record, so support@ can't receive mail.
- Live privacy page is the `main` version; the newer one is on `release/1.0.0`.
- iCloud sync unproven on a device; CloudKit schema needs deploying to Production.
- Not fixed (out of scope): support and privacy pages say a book with sessions can't be deleted (the app now can); the welcome screen says "Everything stays on this phone", which iCloud makes untrue.

## Checks
- Listing check passes, URLs return 200, typecheck clean, jest 73 suites / 946 tests.
- Not run: any device, and nothing was entered in App Store Connect.
