#!/usr/bin/env bash
# Install the app on the running emulator and run every flow, one at a time, recording each
# one. Used by .github/workflows/e2e.yml; also works against a local emulator:
#   bash .maestro/run.sh path/to/app-release.apk
#
# Writes e2e-results/<flow>/ for each flow in .maestro/config.yaml order:
#   junit.xml      Maestro's result for the flow
#   result.txt     exit code and seconds taken
#   maestro/       Maestro's own artifacts (commands.json, logs, failure screenshots)
#   screenshots/   the takeScreenshot steps in the flow, plus the screen as the flow ended
#   video/         a screen recording of the flow (Android caps one file at 3 minutes,
#                  so a long flow comes in parts)
# Exits non-zero if any flow failed, after running them all.
set -uo pipefail
apk="$1"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/e2e-results"
rm -rf "$out" && mkdir -p "$out"

adb install -r "$apk"
# The backups the import flows pick from the system file picker (shared step import-file.yaml).
for fixture in "$root"/.maestro/fixtures/*.json; do
  adb push "$fixture" "/sdcard/Download/$(basename "$fixture")"
done

flows=$(sed -n 's/^  - \(.*\.yaml\)$/\1/p' "$root/.maestro/config.yaml")
failed=0
for file in $flows; do
  flow="${file%.yaml}"
  dir="$out/$flow"
  mkdir -p "$dir/screenshots" "$dir/video" "$dir/maestro"
  echo "::group::$flow"

  # Record the screen in parts until the flow ends.
  rm -f "$dir/.stop"
  (
    i=1
    while [ ! -f "$dir/.stop" ]; do
      adb shell screenrecord --bit-rate 2000000 --time-limit 175 "/sdcard/e2e-$flow-$i.mp4" || break
      i=$((i + 1))
    done
  ) &
  recorder=$!
  sleep 1

  start=$(date +%s)
  before=$(ls -1 "$HOME/.maestro/tests" 2>/dev/null | sort | tail -1)
  # takeScreenshot paths are relative to where Maestro runs, so run it in the screenshots folder.
  (cd "$dir/screenshots" && maestro test "$root/.maestro/$file" --format junit --output "$dir/junit.xml")
  code=$?
  seconds=$(( $(date +%s) - start ))
  printf 'exit=%s\nseconds=%s\n' "$code" "$seconds" > "$dir/result.txt"
  [ "$code" -ne 0 ] && failed=1

  adb exec-out screencap -p > "$dir/screenshots/zz-end-of-flow.png" || rm -f "$dir/screenshots/zz-end-of-flow.png"

  touch "$dir/.stop"
  adb shell pkill -INT screenrecord || true
  wait "$recorder" 2>/dev/null
  sleep 2 # let the last file finish writing
  for part in $(adb shell "ls /sdcard/e2e-$flow-*.mp4 2>/dev/null" | tr -d '\r'); do
    adb pull "$part" "$dir/video/" > /dev/null && adb shell rm "$part"
  done
  rm -f "$dir/.stop"

  # Maestro's own run folder for this flow (commands, logs, screenshots on failure).
  after=$(ls -1 "$HOME/.maestro/tests" 2>/dev/null | sort | tail -1)
  if [ -n "$after" ] && [ "$after" != "$before" ]; then
    cp -R "$HOME/.maestro/tests/$after/." "$dir/maestro/"
  fi
  # In case this Maestro version writes takeScreenshot files next to the flow instead.
  find "$root/.maestro" -maxdepth 1 -name '*.png' -exec mv {} "$dir/screenshots/" \;

  echo "$flow: exit $code in ${seconds}s"
  echo "::endgroup::"
done

exit "$failed"
