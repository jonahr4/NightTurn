# 2026-12-28, claude, nightturn-maestro-ios

## Goal
Run the Maestro flows on an iPhone simulator too, beside the Android emulator.

## Did
- New workflow `e2e-ios.yml`: builds the app for the simulator on `macos-26`, runs the same 12 flows, leaves `e2e-report-ios`. `e2e.yml` is unchanged.
- `.maestro/build-ios.sh` and `run-ios.sh`, usable on any Mac with Xcode.
- Where an iPhone differs, the step is shared: `go-back`, `hide-keyboard`, `pick-file`, `tap-field`. Jest fails a flow that uses plain `back` or `hideKeyboard` outside an Android step.

## Decisions
- A workflow of its own, not a job in `e2e.yml`: when GitHub has no macOS runner it gives up after 15 minutes, and that marked the whole End to end run failed with Android 12 of 12.
- Advisory for now. Android goes in a later PR, once the iPhone run has proven steady.

## Gotchas
- An iPhone hides the text inside a button from Maestro (and VoiceOver) when the button has its own label.
- Maestro counts a wait from the last tap, so short waits run out on a slow runner.
- A new simulator is busy for minutes after it says it has booted.

## Open items
- Release 1.0.1's `series.yaml` uses plain `back` twice: change both to `runFlow: go-back.yaml` when the two meet.
