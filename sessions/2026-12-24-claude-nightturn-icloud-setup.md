# 2026-12-24 claude: NightTurn iCloud setup

Brief: `reading-app-attempts/NIGHTTURN-ICLOUD-SETUP-2026-12-24.md` (agent-context repo).
Branch `overnight/icloud-setup` from `release/1.0.0` at dae4213 (after PR #42 and #43).

## Progress

- 14:25 Worktree created.
- 14:35 Diagnosis done (below).
- 14:55 Fixes in: coded CloudKit errors, new sync states, build detection, Settings copy.
- 15:05 `development-device` EAS profile, `MARGINALIA_ICLOUD_ENV` in the config plugin, docs.
- 15:15 Rebased on b214d72 (Goodreads link, landed during the work). Screenshots pushed.
- 15:25 PR opened: https://github.com/jonahr4/NightTurn/pull/44

## Diagnosis, link by link

1. **The build on the phone.** Can't be established from the repo: no version tags, no
   release-build runs, no EAS build records here, and this Mac isn't logged in to EAS.
   "Not available in this build" means `requireOptionalNativeModule('MarginaliaSync')`
   found nothing, or `isAvailable()` found no `MarginaliaICloudContainer` key. Two repo
   facts point to Expo Go: the README says to run the app on the iPhone with Expo Go, and
   the `development` EAS profile is `ios.simulator: true`, so it can't install on a phone
   at all. A development build on the phone was never possible from `eas.json`.
2. **Prebuild.** Fine. `expo prebuild --platform ios --clean` writes both the entitlement and
   the Info.plist key, and autolinking finds `MarginaliaSync` (pod `MarginaliaSync`,
   Swift module `MarginaliaSync`).
3. **Container and App ID.** Every string agrees: `iCloud.com.jonahrothman.nightturn` and
   `com.jonahrothman.nightturn` in app.json, plugin output, README, PRIVACY, LISTING,
   docs. Swift reads the container from Info.plist (no hard-coded copy). Apple's side can't
   be checked from here.
4. **Runtime.** Three states were hidden behind other copy:
   - `temporarilyUnavailable` (signed in, needs the password again) showed as "Waiting for a
     connection", which never clears on its own.
   - Any thrown CloudKit error (bad container, missing entitlement, not authenticated,
     permission failure) showed as "Waiting for a connection" too.
   - Per-record save errors (for example, no schema in CloudKit Production) showed as
     "Synced, with changes still waiting" with no reason.
   And when `cloud` is false, Expo Go, a build without the module, and a build without the
   key all said the same "Not available in this build".
5. **EAS.** `/ios` is gitignored, so EAS runs prebuild and the plugin. `modules/` is tracked,
   so it is uploaded. Nothing skips the plugin. Internal (ad hoc) and TestFlight builds use
   CloudKit **Production**, so the schema must be deployed there or every save fails.


## What changed

- Swift: CloudKit errors become coded exceptions (`CLOUD_OFFLINE`, `CLOUD_NO_ACCOUNT`,
  `CLOUD_NOT_SET_UP`, `CLOUD_FAILED`); `temporarilyUnavailable` and `couldNotDetermine` are
  reported as themselves.
- Engine: new states `unavailable`, `notSetUp`, `failed`; reports carry iCloud's reason.
- `lib/sync/build.ts` + `native.ts`: `cloudBuild()` tells Expo Go, no module, no container
  and other platforms apart. Settings and Your data show each with its own fix.
- `eas.json`: `development-device` (internal, device, CloudKit Development). The plugin
  writes `com.apple.developer.icloud-container-environment` only when
  `MARGINALIA_ICLOUD_ENV` is set.
- Docs: `docs/sync.md` "Check it on the phone" (table of Settings messages, Apple steps,
  build, schema deploy), README, `appstore/CHECKLIST.md`.
- Not changed: container, bundle id, zone name, background modes, pushes, capabilities.

## Checks

- `npm run typecheck` clean. `npx jest`: 73 suites, 946 tests pass (131 in `tests/sync/`).
- `expo prebuild --platform ios --clean`: entitlement and Info.plist key present; with
  `MARGINALIA_ICLOUD_ENV=Development` the environment key is added too.
- Swift type-checks against the macOS 26 SDK's CloudKit (Swift 5 and 6 modes, Expo types
  stubbed). No Xcode on this Mac, so no iOS build.
- Not run: any EAS build, any device. Real-device sync is Jonah's step.
- No new conflicts with open PRs #5, #22, #24, #27 (`git merge-tree`).

PR: https://github.com/jonahr4/NightTurn/pull/44 (against `release/1.0.0`, not merged).
