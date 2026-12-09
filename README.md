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
| `checks.yml` | every push and pull request | `npm ci`, typecheck, Jest | about 2 |
| `e2e.yml` | nightly 3:17 AM ET, on demand, and on PRs that change `.maestro/` | Android release build, emulator, the Maestro flows in `.maestro/` | about 30 |
| `release-build.yml` | a `v*` tag is pushed, or on demand | typecheck, Jest, then `eas build --platform ios --profile production --no-wait` | about 3 |

Why it costs nothing: every job runs on `ubuntu-latest`, which this private repo gets
2,000 free minutes a month for (macOS runners would count ten times over, so there are
none). The nightly emulator run is the big one, about 900 minutes a month; turn off its
`schedule` if the minutes are needed elsewhere. The iOS build itself happens on Expo's
servers under the EAS free tier, and nothing is submitted to App Store Connect from CI.

Android exists only as the emulator target for Maestro. Sync is Apple-only (the iCloud
module declares only the apple platform), so it is off there.

`release-build.yml` needs two things only Jonah can do: run `eas init` once (it writes the
EAS project id into the app config) and add an `EXPO_TOKEN` repository secret.

Run the flows locally against an Android emulator: build the APK as `e2e.yml` does, then
`bash .maestro/run.sh android/app/build/outputs/apk/release/app-release.apk`.
