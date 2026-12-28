# 2026-12-27, claude, nightturn-live-activities

Brief: reading-app-attempts/NIGHTTURN-LIVE-ACTIVITIES-2026-12-27.md
Read first: `docs/live-activity.md`

## Goal
The running reading session on the Lock Screen and in the Dynamic Island, with Pause, Resume and Lap buttons that work without opening the app, and a switch in Settings.

## Did
- Route: `expo-widgets` 58 (Expo's own; its buttons are App Intents). Layout and logic in `lib/activity/`, switch in Settings, Reading, Timer.
- `modules/live-taps` (Swift): keeps each tap, starts React Native without a screen when iOS had closed the app, and holds the tap open until the Lock Screen shows it.
- No Xcode on the mini, so a workflow on the evidence branch built the Release app on a GitHub macOS runner and drove it with a UI test (iPhone 17 Pro simulator, iOS 26.5).
- Found and fixed that way: a crash on every tap (`RCTDevMenuConfiguration.default()` is nil in release builds); a tap that started the app was saved but shown up to 30 s late (the intent ended at once, so iOS slowed the app down); text squeezed in the expanded island (iOS caps it at 160 points tall).
- Checks: typecheck clean; Jest 78 suites / 998 tests on main, 79 / 1028 after.

## Decisions
- A running lap says "0:00 left to beat", never "Ahead": iOS can redraw late while the app is asleep.
- Development builds do not start JavaScript in the background; the dev launcher picks their bundle.

## Open items
- Not run on a real iPhone. The first EAS build has to be run by hand, to sign in to Apple.

## Pointers
- `docs/live-activity.md`; evidence on `overnight/pr-screenshots-live-activities-2026-12-27`.
