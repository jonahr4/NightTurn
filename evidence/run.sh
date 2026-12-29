#!/usr/bin/env bash
# Drives the app while the simulator itself goes between Light and Dark Mode. Pictures in shots/.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd); mkdir -p shots; out=$PWD/shots; app=com.jonahrothman.nightturn
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | last | .identifier'); echo "$runtime" > "$out/runtime.txt"
udid=$(xcrun simctl create ev "iPhone 17 Pro" "$runtime"); xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b
mode() { xcrun simctl ui "$udid" appearance "$1"; sleep 5; }
shot() { sleep 2; xcrun simctl io "$udid" screenshot "$out/$1.png" > /dev/null 2>&1; echo "shot $1 (device $(xcrun simctl ui "$udid" appearance))"; }
fail=0
flow() { (cd "$out" && maestro --device "$udid" test "$here/flows/$1.yaml") || { fail=1; shot "FAILED-$1"; }; }
mode light
xcrun simctl install "$udid" app-out/NightTurn.app
flow start;            shot 01-first-run-device-light
flow settings;         shot 02-settings-night
flow pick-system
[ $fail = 0 ] || { cp ~/.maestro/tests/*/maestro.log "$out/"; exit 1; }
shot 03-system-picked-device-light
mode dark;             shot 04-device-turned-dark
mode light;            shot 05-device-turned-light
# Changed while the app is out of sight, then opened again without a restart.
xcrun simctl launch "$udid" com.apple.Preferences > /dev/null; sleep 6
mode dark; xcrun simctl launch "$udid" $app > /dev/null; sleep 4; shot 06-changed-in-background-dark
xcrun simctl launch "$udid" com.apple.Preferences > /dev/null; sleep 6
mode light; xcrun simctl launch "$udid" $app > /dev/null; sleep 4; shot 07-changed-in-background-light
# A cold start in each mode.
xcrun simctl terminate "$udid" $app; xcrun simctl launch "$udid" $app > /dev/null; sleep 10; shot 08-restart-device-light
xcrun simctl terminate "$udid" $app; mode dark; xcrun simctl launch "$udid" $app > /dev/null; sleep 10; shot 09-restart-device-dark
mode light
for f in books book progress months speed history discover start-sheet timer stop; do flow $f; shot "paper-$f"; done
# With the running timer on screen, in both modes.
flow back-to-timer; mode dark; shot 10-timer-device-turned-dark
# Paper picked by name stays light on a dark device.
flow hide-timer; flow settings; flow pick-paper; shot 11-paper-device-dark
cp ~/Library/Logs/DiagnosticReports/NightTurn* "$out/" 2>/dev/null
mkdir -p "$out/maestro"; cp ~/.maestro/tests/*/maestro.log "$out/maestro/" 2>/dev/null
xcrun simctl shutdown "$udid"; exit $fail
