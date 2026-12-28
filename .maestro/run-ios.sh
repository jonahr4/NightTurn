#!/usr/bin/env bash
# The iPhone version of run.sh: install the app on the booted simulator and run every flow, one at
# a time, recording each one. Used by .github/workflows/e2e-ios.yml; also works on a Mac with Xcode:
#   bash .maestro/build-ios.sh /tmp/nightturn && bash .maestro/run-ios.sh /tmp/nightturn/NightTurn.app
#
# Writes the same e2e-results/<flow>/ folders as run.sh (see there), with these differences:
#   video/         one recording per flow, since the simulator has no 3 minute limit
#   device.log     what the app logged during the flow
# and e2e-results/crashes/ if the app crashed. Exits non-zero if any flow failed, after running
# them all.
set -uo pipefail
app="$1"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/e2e-results"
rm -rf "$out" && mkdir -p "$out"

udid=$(xcrun simctl list devices booted | grep -Eo '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1)
[ -n "$udid" ] || { echo "No booted simulator."; exit 1; }

# Type exactly what the flows say: no autocorrect, no suggestions, and no "Speed up your typing"
# card, which a new simulator shows over the keyboard the first time.
for setting in KeyboardAutocorrection KeyboardPrediction KeyboardCheckSpelling KeyboardShowPredictionBar SmartPunctuationEnabled; do
  xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences "$setting" -bool false
  xcrun simctl spawn "$udid" defaults write com.apple.Preferences "$setting" -bool false
done
xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true

# Reduce Motion on, as run.sh's emulator has animations off, so screens settle sooner.
xcrun simctl spawn "$udid" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true

xcrun simctl install "$udid" "$app" || exit 1

# The backups the import flows pick (shared step pick-file.yaml) go where the Files app keeps
# "On My iPhone". Opening Files once makes that folder.
xcrun simctl launch "$udid" com.apple.DocumentsApp > /dev/null
files=""
for _ in $(seq 1 30); do
  for group in "$HOME/Library/Developer/CoreSimulator/Devices/$udid/data/Containers/Shared/AppGroup"/*/; do
    id=$(plutil -extract MCMMetadataIdentifier raw "$group.com.apple.mobile_container_manager.metadata.plist" 2>/dev/null)
    [ "$id" = group.com.apple.FileProvider.LocalStorage ] && files="${group}File Provider Storage"
  done
  [ -n "$files" ] && break
  sleep 2
done
[ -n "$files" ] || { echo "The Files app made no On My iPhone folder."; exit 1; }
mkdir -p "$files" && cp "$root"/.maestro/fixtures/*.json "$files/"
sleep 3
xcrun simctl terminate "$udid" com.apple.DocumentsApp

# A new simulator goes on setting itself up for minutes after it says it has booted, and the first
# flow then stalls (one look at the screen took 48 seconds in a CI run). Open the app once, then
# wait for the Mac to calm down: load under twice its cores, or 5 minutes at most.
xcrun simctl launch "$udid" com.jonahrothman.nightturn > /dev/null
calm=$(( $(sysctl -n hw.ncpu) * 2 ))
for i in $(seq 1 20); do
  load=$(sysctl -n vm.loadavg | awk '{print $2}')
  echo "Load $load (starting under $calm)"
  [ "$i" -gt 2 ] && [ "${load%%[.,]*}" -lt "$calm" ] && break
  sleep 15
done
xcrun simctl terminate "$udid" com.jonahrothman.nightturn

flows=$(sed -n 's/^  - \(.*\.yaml\)$/\1/p' "$root/.maestro/config.yaml")
failed=0
for file in $flows; do
  flow="${file%.yaml}"
  dir="$out/$flow"
  mkdir -p "$dir/screenshots" "$dir/video" "$dir/maestro"
  echo "::group::$flow"

  xcrun simctl io "$udid" recordVideo --codec h264 --force "$dir/video/$flow.mp4" > /dev/null 2>&1 &
  recorder=$!
  xcrun simctl spawn "$udid" log stream --level default --predicate 'process == "NightTurn"' > "$dir/maestro/device.log" 2>&1 &
  logger=$!
  sleep 1

  start=$(date +%s)
  before=$(ls -1 "$HOME/.maestro/tests" 2>/dev/null | sort | tail -1)
  # takeScreenshot paths are relative to where Maestro runs, so run it in the screenshots folder.
  (cd "$dir/screenshots" && maestro --device "$udid" test "$root/.maestro/$file" --format junit --output "$dir/junit.xml")
  code=$?
  seconds=$(( $(date +%s) - start ))
  printf 'exit=%s\nseconds=%s\n' "$code" "$seconds" > "$dir/result.txt"
  [ "$code" -ne 0 ] && failed=1

  xcrun simctl io "$udid" screenshot "$dir/screenshots/zz-end-of-flow.png" > /dev/null 2>&1

  # Ctrl-C is how recordVideo is told to finish the file.
  kill -INT "$recorder" 2>/dev/null
  wait "$recorder" 2>/dev/null
  kill "$logger" 2>/dev/null
  wait "$logger" 2>/dev/null

  # Maestro's own run folder for this flow (commands, logs, screenshots on failure).
  after=$(ls -1 "$HOME/.maestro/tests" 2>/dev/null | sort | tail -1)
  if [ -n "$after" ] && [ "$after" != "$before" ]; then
    cp -R "$HOME/.maestro/tests/$after/." "$dir/maestro/"
    # Everything the whole simulator logged, 30 MB or more a flow. device.log has the app's part.
    find "$dir/maestro" -name device-simulator.log -delete
  fi

  echo "$flow: exit $code in ${seconds}s, load $(sysctl -n vm.loadavg)"
  echo "::endgroup::"
done

if ls "$HOME/Library/Logs/DiagnosticReports"/NightTurn* > /dev/null 2>&1; then
  mkdir -p "$out/crashes" && cp "$HOME/Library/Logs/DiagnosticReports"/NightTurn* "$out/crashes/"
  echo "::warning::The app crashed during the run: see crashes/ in the report."
fi
exit "$failed"
