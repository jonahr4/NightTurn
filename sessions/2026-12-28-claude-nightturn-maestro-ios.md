# 2026-12-28, claude, nightturn-maestro-ios

## Goal
Run the Maestro flows on an iPhone simulator too, beside the Android emulator.

## Did
- New workflow `e2e-ios.yml`: builds the app for the simulator on `macos-26`, runs the same 13 flows, leaves `e2e-report-ios`. `e2e.yml` is unchanged.
- `.maestro/build-ios.sh` and `run-ios.sh`, usable on any Mac with Xcode.
- Where an iPhone differs, the step is shared: `go-back`, `hide-keyboard`, `pick-file`, `tap-field`, `type-page`. Jest fails a flow that uses plain `back` or `hideKeyboard` outside an Android step.

## Decisions
- A workflow of its own, not a job in `e2e.yml`: when GitHub has no macOS runner it gives up after 15 minutes, and that marked the whole End to end run failed with Android 12 of 12.
- Started on `main`, moved onto `release/1.0.1` when the PR was. `series.yaml` came with it and goes back the shared way.
- Advisory for now. Android goes in a later PR, once the iPhone run has proven steady.

## Gotchas
- An iPhone hides the text inside a button from Maestro (and VoiceOver) when the button has its own label.
- Maestro counts a wait from the last tap, so short waits run out on a slow runner.
- A new simulator is busy for minutes after it says it has booted, and GitHub's Mac has 3 cores. The first runs failed a flow or two each, never the same ones, with a load of 200 to 690. Turning off Spotlight and the simulator's push, widgets and search services, and waiting before the first flow, brought it to 5 to 60: 12 of 12.
- Page fields select their text on focus. On an iPhone that can land after the first typed digit, so "300" became "00". `type-page.yaml` looks, and types it again.
- GitHub can go hours without a free Mac: one run took 8 tries, 7 of them 15 minutes of waiting for nothing.
- On an iPhone the series link in the middle of a shelf row takes the tap, and the hold too: the series opens, not the book or its menu. The flows press the cover.

## Open items
- Jonah to decide: should holding a row on its series link open the book's menu? (`SeriesLink` with `inline`, in `BookRow`.)
- Watch it for a week or two, then decide on dropping Android.
