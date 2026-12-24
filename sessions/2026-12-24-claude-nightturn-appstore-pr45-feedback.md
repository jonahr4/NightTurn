# 2026-12-24, claude, nightturn-appstore-pr45-feedback

Brief: reading-app-attempts/NIGHTTURN-PR45-FEEDBACK-2026-12-24.md (Jonah's PR #45 comment, 20:36 UTC)

## Did
- Base check: branch already sat on `release/1.0.0` f0912b3 (#44 included), so no rebase was needed.
- Paper is the shipping set. New order: timer, books a year, Discover, streak, months, sessions, faster.
- Frame 1: no logo. The word Discover now shows in full behind the timer.
- No highlights: outline and dimming removed (paper, lamplight, overlay); callout keeps its lifted card, no outline.
- Shelf: 34-book goal, 32 finished and 2 in hand, two full rows of 17 (the app draws 17 a row).
- Sessions chart: 29 timed sessions instead of 322; the rest are logged by hand (296 sessions in all).
- Demo library: 15 more real books, 45 in all. Cover warm-up now waits for the whole lookup queue.
- Banners unchanged: their captures are frozen in `appstore/package/raw/banner/`.
- Preview mockup and storyboard rebuilt in the same order.

## Checks
- typecheck clean; jest 73 suites / 946 tests; listing check ok; 56 store frames + 3 banners exact size, RGB, no alpha; video H.264 886x1920, 24.9 s.
- No changes to app code, app.json, seed/library.json, appstore/LISTING.md or PR #22.

## Assumed
- "Out of 34 books and only Summer" read as dictation for "only some are (filled)".

## Pointers
- PR reply: https://github.com/jonahr4/NightTurn/pull/45#issuecomment-8046506335
