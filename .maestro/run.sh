#!/usr/bin/env bash
# Install the app on the running emulator and run every flow. Used by .github/workflows/e2e.yml;
# also works against a local emulator:  bash .maestro/run.sh path/to/app-release.apk
set -euo pipefail
apk="$1"
adb install -r "$apk"
# The backup the import flow picks from the system file picker.
adb push .maestro/fixtures/maestro-backup.json /sdcard/Download/maestro-backup.json
maestro test .maestro --format junit --output maestro-report.xml
