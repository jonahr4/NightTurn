#!/usr/bin/env bash
# Films the countdown in Night and Paper, then Cancel, a skip, and leaving the app mid count.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd); mkdir -p shots; out=$PWD/shots; app=com.jonahrothman.nightturn
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | last | .identifier'); echo "$runtime" > "$out/runtime.txt"
udid=$(xcrun simctl create ev "iPhone 17 Pro" "$runtime"); xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" app-out/NightTurn.app
xcrun simctl launch "$udid" $app > /dev/null
calm=$(( $(sysctl -n hw.ncpu) * 5 ))
for i in $(seq 1 32); do l=$(sysctl -n vm.loadavg | awk '{print $2}'); echo "load $l"; [ "$i" -gt 3 ] && [ "${l%%[.,]*}" -lt "$calm" ] && break; sleep 15; done
shot() { sleep 2; xcrun simctl io "$udid" screenshot "$out/$1.png" > /dev/null 2>&1; }
fail=0
flow() { (cd "$out" && maestro --device "$udid" test "$here/flows/$1.yaml") || { fail=1; echo "FAILED $1"; shot "FAILED-$1-$2"; }; }
film() { # name, flow
  xcrun simctl io "$udid" recordVideo --codec h264 --force "$out/$1.mp4" > /dev/null 2>&1 & local rec=$!
  sleep 2; flow "$2" "$1"; sleep 2; kill -INT $rec; wait $rec
  mkdir -p "$out/$1"; ffmpeg -loglevel error -i "$out/$1.mp4" -vf fps=30,scale=402:-2 -q:v 3 "$out/$1/%04d.jpg"
  echo "filmed $1, load $(sysctl -n vm.loadavg)"
}
flow start x; flow form x; shot night-form; film night count; shot night-timer
flow start x; flow form x; film cancel cancel; shot cancel-end
film skip skip; shot skip-end
flow start x; flow form x; film leave leave; sleep 15; xcrun simctl launch "$udid" $app > /dev/null; sleep 3; shot leave-back
flow start x; flow settings x; flow pick-paper x
xcrun simctl terminate "$udid" $app; xcrun simctl launch "$udid" $app > /dev/null; sleep 8
flow form x; shot paper-form; film paper count; shot paper-timer
cp ~/Library/Logs/DiagnosticReports/NightTurn* "$out/" 2>/dev/null
xcrun simctl shutdown "$udid"; exit $fail
