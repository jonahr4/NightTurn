# 2026-12-27, claude, nightturn-kindle-percent-laps

Brief: reading-app-attempts/NIGHTTURN-KINDLE-PERCENT-LAPS-2026-12-27.md

## Goal
Laps by percent (1, 3, 5%) for a Kindle, beside laps by pages.

## Did
- Start and Timer: a switch between pages and percent. The last choice is remembered (`lap_unit`, `lap_percent` settings); pages is still the default.
- `lib/laps.ts`: how a lap and a place read in percent. `percentPages` in `lib/types.ts` does the conversion.
- The running timer stores its percent (`live_session.lap_percent`, migration 4). Sessions, laps, pace and badges still store and use pages only.
- The stop screen opens in percent after percent laps.
- No page count: both screens say so, and the session laps in pages.

## Decisions
- A lap is a fixed number of whole pages, so on some books the percents drift slightly over a long session (3% of 380 is 11 pages, 2.9%).
- Typing the percent a lap ended on means that lap's page. Worked out from the percent alone it could land a page short, and a session shorter than its laps loses them.
- Each recorded lap keeps the terms it was read in after a switch.

## Open items
- Not seen on a phone.
- Settings has no percent default picker; the last choice is the default.
- The recap and History still read in pages.
