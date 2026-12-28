#!/usr/bin/env bash
# run.sh <before|after> <device name> <out dir>: installs app-out/NightTurn.app and drives the Change flow.
set -uo pipefail
which=$1; device=$2; out=$(mkdir -p "$3" && cd "$3" && pwd); here=$(cd "$(dirname "$0")" && pwd)
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | last | .identifier')
echo "$runtime" > "$out/runtime.txt"
udid=$(xcrun simctl create ev "$device" "$runtime"); xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b
for s in KeyboardAutocorrection KeyboardPrediction KeyboardShowPredictionBar; do xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences $s -bool false; done
xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
xcrun simctl install "$udid" app-out/NightTurn.app
# Once through, so the covers are already saved when recording.
(cd "$out" && maestro --device "$udid" test "$here/flows/setup.yaml" "$here/open.yaml"); sleep 15
fail=0; flows=$which; [ "$which" = after ] && flows="after dismiss typed"
for f in $flows; do
  (cd "$out" && maestro --device "$udid" test "$here/flows/setup.yaml") || fail=1
  sleep 5
  xcrun simctl io "$udid" recordVideo --codec h264 --force "$out/$f.mp4" & rec=$!; sleep 2
  (cd "$out" && maestro --device "$udid" test "$here/flows/$f.yaml") || { fail=1; xcrun simctl io "$udid" screenshot "$out/$f-FAILED.png"; }
  kill -INT $rec; wait $rec
done
if [ "$which" = after ]; then
  (cd "$out" && maestro --device "$udid" test "$here/flows/setup.yaml" && maestro --device "$udid" test "$here/open.yaml")
  maestro --device "$udid" hierarchy > "$out/hierarchy-open.json"
fi
cp ~/Library/Logs/DiagnosticReports/NightTurn* "$out/" 2>/dev/null
xcrun simctl shutdown "$udid"; xcrun simctl delete "$udid"
exit $fail
