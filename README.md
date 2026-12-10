# Marginalia

A private reading stopwatch for iPhone. Expo and React Native, SQLite on the device.

    npm install
    npm test                 # Jest: reading logic, database, sync, catalogue
    npm run typecheck
    npx expo start --go      # on an iPhone with Expo Go
    npm run preview:app      # the app in a browser, for development only
    npm run export:web       # the public website

| Where | What |
|---|---|
| `app/` | routes only |
| `screens/`, `components/`, `hooks/`, `theme/` | the interface |
| `lib/` | reading logic; `lib/db/` schema, migrations, reads and writes |
| `web/` | the public website |
| `seed/` | first-run library, left out of production builds |

See `TO-MACKY.md` for status, `BUILD-LOG.md` for decisions and `MOBILE-DESIGN.md` for style.

## CI (GitHub Actions, Linux only, $0)

| Workflow | Runs when | What | Minutes |
|---|---|---|---|
| `checks.yml` | every push and pull request | `npm ci`, typecheck, Jest, a results report | about 2 |
| `e2e.yml` | nightly 3:17 AM ET and on demand. **Not on PRs for now** (see below) | Android release build used only as the emulator's app (not kept), the Maestro flows in `.maestro/` with a video and screenshots of each, a results report | about 29 |
| `release-build.yml` | a `v*` tag is pushed, or on demand | typecheck, Jest, then `eas build --platform ios --profile production --no-wait` | about 3 |

Reports: each run's Summary page on GitHub shows the results (checks: every failure and a table
of test files; end to end: each flow, its steps, the failing step and message). The artifacts on
the same page hold the rest: `checks-report` and `e2e-report` (unzip, open `index.html`: the
results page with each flow's video and screenshots). There is no hosted results page: the
repo is private, and GitHub Pages on a private repo needs a paid plan.
The reports are written by `.github/scripts/checks-report.mjs` and `e2e-report.mjs`.

### Remember for later

- **Per-PR end to end is OFF** (since Dec 10, 2026) to save minutes. PRs get Checks only.
  To turn it back on, delete the one `if: github.event_name != 'pull_request'` line on the
  `maestro` job in `e2e.yml`. Until then the E2E check on a PR shows as skipped; run it by
  hand from the Actions tab (End to end, Run workflow, pick the branch) before merging
  anything that changes the UI.
- **Docs-only changes skip end to end**, even once per-PR E2E is back on. A PR whose changes
  are all `.md` files, `appstore/**` or `docs/**` does not start `e2e.yml` (`paths-ignore`),
  because nothing the app runs changed and a run costs about 29 minutes. A skipped run means
  the flows did NOT run for that push. (A PR that touches any other file runs as normal.)
  Checks (typecheck and Jest) is not filtered and runs on every push.
- **Nightly starts only after this is on `main`.** GitHub runs `schedule` triggers from the
  default branch only, and `main` has no workflows yet, so no nightly run has happened.
- **No iOS build per PR yet.** Options, none set up (all need Jonah):
  - EAS Build (Expo's servers, free plan): needs an Expo account, `eas init`, and an
    `EXPO_TOKEN` repo secret. A build for a real iPhone also needs the Apple Developer
    Program ($99/year) and either TestFlight or registered devices. The free plan has a
    small monthly build allowance, so trigger it by hand or by PR label, not on every push.
  - A GitHub macOS runner could build an unsigned Simulator app with no accounts, but it
    only runs in Xcode's Simulator on a Mac (not on a phone), macOS minutes count 10x
    (one build is roughly 150 to 250 of the 2,000), and the iCloud module needs Xcode 26.4+.

Why it costs nothing: every job runs on `ubuntu-latest`, which this private repo gets
2,000 free minutes a month for (macOS runners would count ten times over, so there are
none). End to end is the big one: about 29 minutes a run (17 of them building the Android
app, about 8 for the emulator and the four flows), so nightly is about 870 to 900 minutes a
month. A weekly schedule would be about 120. The iOS release build happens on Expo's
servers under the EAS free tier, and nothing is submitted to App Store Connect from CI.

Android exists only as the emulator target for Maestro (the app is iOS only, and no Android
build is kept or shipped). Sync is Apple-only (the iCloud
module declares only the apple platform), so it is off there.

`release-build.yml` needs two things only Jonah can do: run `eas init` once (it writes the
EAS project id into the app config) and add an `EXPO_TOKEN` repository secret.

Run the flows locally against an Android emulator: build the APK as `e2e.yml` does, then
`bash .maestro/run.sh android/app/build/outputs/apk/release/app-release.apk`, then
`node .github/scripts/e2e-report.mjs` for the report in `e2e-results/`.
