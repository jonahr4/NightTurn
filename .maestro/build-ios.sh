#!/usr/bin/env bash
# Build the app for the iPhone simulator: a release build, so the JavaScript is inside the app and
# no Metro server is needed, with the seed library (the default outside production). Ad hoc signed,
# so no certificate or Apple account is involved. Needs a Mac with Xcode, and `npm ci` done.
#   bash .maestro/build-ios.sh path/to/output-folder     leaves NightTurn.app in that folder
# Used by .github/workflows/e2e-ios.yml, whose cache of the built app is keyed on this file too.
set -euo pipefail
out="$1"
cd "$(dirname "$0")/.."
mkdir -p "$out"
derived="$(mktemp -d)"
log="$out/build.log"

CI=1 npx expo prebuild --platform ios
xcodebuild -workspace ios/NightTurn.xcworkspace -scheme NightTurn -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath "$derived" \
  ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=NO CODE_SIGN_IDENTITY=- AD_HOC_CODE_SIGNING_ALLOWED=YES \
  > "$log" 2>&1 || { grep -nE 'error:|fatal|FAILED' "$log" | head -60; tail -40 "$log"; exit 1; }

rm -rf "$out/NightTurn.app"
cp -R "$derived/Build/Products/Release-iphonesimulator/NightTurn.app" "$out/"
rm -rf "$derived" "$log"
