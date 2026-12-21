#!/usr/bin/env bash
# Local production build for TestFlight / App Store. Upload the result with Transporter.
# EAS bumps ios.buildNumber and rewrites app.json in expanded JSON; we keep only the bump.
set -euo pipefail
cd "$(dirname "$0")/.."

read_field() { node -p "require('./app.json').expo.$1"; }

version=$(read_field version)
current=$(read_field ios.buildNumber)
echo "NightTurn $version, build $current -> $((current + 1))"
read -r -p "Start a local production build? [y/N] " ok
[[ "$ok" == [yY] ]] || exit 1

mkdir -p builds
backup=$(mktemp)
cp app.json "$backup"
restore() { cp "$backup" app.json; rm -f "$backup"; }
trap restore ERR INT

tmp="builds/.building-$(date +%s).ipa"
eas build --platform ios --profile production --local --output "$tmp"

build=$(read_field ios.buildNumber)
trap - ERR INT
restore
sed -i '' "s/\"buildNumber\": \"$current\"/\"buildNumber\": \"$build\"/" app.json

out="builds/NightTurn-$version-$build.ipa"
mv "$tmp" "$out"
echo
echo "Built $out (version $version, build $build)"
echo "Next: drag it into Transporter, then commit app.json on the release branch."
