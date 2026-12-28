#!/usr/bin/env bash
# run.sh <before|after> <device name> <out dir>: installs app-out/NightTurn.app, finishes a book, and
# photographs the screen every second after Done, then Settings.
set -uo pipefail
which=$1; device=$2; out=$(mkdir -p "$3" && cd "$3" && pwd); here=$(cd "$(dirname "$0")" && pwd)
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | last | .identifier')
echo "$runtime" > "$out/runtime.txt"
udid=$(xcrun simctl create ev "$device" "$runtime"); xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b
for s in KeyboardAutocorrection KeyboardPrediction KeyboardShowPredictionBar; do xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences $s -bool false; done
xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
xcrun simctl install "$udid" app-out/NightTurn.app
fail=0
flow() { (cd "$out" && maestro --device "$udid" test "$here/flows/$1.yaml") || { fail=1; xcrun simctl io "$udid" screenshot "$out/$1-FAILED.png"; }; }
after_done() { for i in 1 2 3 4 5 6; do xcrun simctl io "$udid" screenshot "$out/$1-$i.png"; sleep 1; done; maestro --device "$udid" hierarchy > "$out/$1.json"; }
shot() { xcrun simctl io "$udid" screenshot "$out/$1.png"; }
# Once through first, so covers are saved.
flow finish; flow finish; shot 1-finished; flow done; after_done 2-after-done
flow settings; shot 3-settings
if [ "$which" = after ]; then flow stop-asking; shot 4-settings-on; flow finish-again; flow done; after_done 5-after-done-stopped; fi
cp ~/Library/Logs/DiagnosticReports/NightTurn* "$out/" 2>/dev/null
xcrun simctl shutdown "$udid"; xcrun simctl delete "$udid"
exit $fail
