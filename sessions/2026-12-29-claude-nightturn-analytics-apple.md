# 2026-12-29, claude, nightturn-analytics-apple

Read first: sessions/2026-12-26-claude-nightturn-analytics-ideas.md

## Goal
PR #50: get as much as possible from Apple's own analytics, with no change to the privacy promise.

## Did
- `eas.json` production: React Native's prebuilt framework now brings its crash symbols. Archived unsigned both ways on a GitHub Mac to check.
- `site/index.html`: the two App Store links send the site's address as referrer; the rest of the site still sends none.
- `tests/apple-analytics.test.ts`, and a checklist at the top of `appstore/ANALYTICS-IDEAS.md`.

## Decisions
- No MetricKit: it reports to the app on the phone, not to Jonah.

## Open items
- Jonah: the App Store Connect checks in the doc. Whether to ask readers to turn on Share With App Developers.
- Nine other prebuilt frameworks still have no symbols in the archive, `hermesvm` among them.
- Not proven: that the referrer change makes the site show under Web Referrer.

## Pointers
- PR: https://github.com/jonahr4/NightTurn/pull/50
- Archive check: branch `overnight/pr-screenshots-analytics-2026-12-29`
