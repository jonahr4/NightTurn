# 2026-12-24, claude, nightturn-appstore-screenshots-allsizes

Brief: reading-app-attempts/NIGHTTURN-APPSTORE-SCREENSHOTS-ALLSIZES-2026-12-24.md

## Did
- PR #45 is merged, so this starts from `release/1.0.0` b55c48a.
- Read Apple's screenshot specifications (Dec 24). iPhone Duo is real and has its own slots; the brief said it does not exist. Made Duo sets as well as iPad.
- 84 new screenshots: 7 frames x 4 looks x 3 sizes (iPad 13" 2064x2752, Duo inner 2007x2853, Duo outer 1398x2034).
- Pipeline: `--size`, wide layout, `scripts/appstore-image-check.mjs`; a capture now fails if Chrome goes away.
- iPhone sets not changed: 1206x2622 fills Apple's required iPhone slot.

## Decisions
- No separate 12.9" or 6.5" set: Apple scales 13" down, and 6.5" is only needed when the large set is missing.
- Duo outer slot shows the Duo open: the web preview can't draw the closed Duo's side bars.

## Open items
- No simulator here: compare iPad and Duo frames with a real one (tab bar position, status bar).
- App: on iPad the timer's progress bar and figures run the full width while laps and buttons keep the column; the backup reminder says "this phone" on iPad.
- `appstore/CHECKLIST.md` points at `appstore/screenshots/ipad-13/`, which does not exist. Left for the listing session.
