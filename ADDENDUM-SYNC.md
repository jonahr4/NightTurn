# Addendum: iCloud sync between devices (v1)

Jonah reads on an iPhone and an iPad and wants both to show the same library without an
account. Decided 2026-12-08. This ships in v1, before the first App Store submission.

## What this changes in BRIEF.md

These lines in `BRIEF.md` are superseded, and only these:

- "No sync engine, no server": there is now a sync engine. There is still no server of ours.
- "nothing leaves the phone except Open Library lookups": the library also goes to the
  reader's own private iCloud database, which we cannot read.
- "No background modes of any kind": still true as built. One, `remote-notification`, would
  be allowed later for silent CloudKit change pushes, and no other (see Status).

Everything else stands: no accounts, no sign-in screen, no analytics, no ads, no crash SDKs,
no server of ours, and the app works fully offline and with iCloud off. App Privacy stays
"Data Not Collected" (confirm against Apple's definition before submission and record the
reasoning in `appstore/PRIVACY.md`).

## The approach

The CloudKit **private** database, in one custom zone (`Library`), through plain CloudKit
operations: fetch changes since a change token, and save only over the server copy a record
was based on. (Planned as `CKSyncEngine`; see Status for why not.) SQLite on each device
stays the source of truth; sync runs underneath it.

- **On by default.** No prompt. If the device has no iCloud account, or iCloud is off for
  the app, the app stays local and Settings says so.
- **Native side:** a local Expo module, `modules/marginalia-sync/` (Swift, Expo Modules API),
  that implements `Transport` (`account`, `fetch`, `save`). It knows nothing about books:
  fields travel as JSON text, and the change token and each record's change tag come back
  to JS as opaque strings, stored in SQLite.
- **JS side:** `lib/sync/`, pure TypeScript: local change tracking, row/record mapping and
  merge rules. All of it unit tested on Linux.
- **Change tracking in SQLite.** Migration 2 adds `updated_at` to books, sessions, notes and
  settings, a `tombstones` table for deletions, a `sync_outbox` filled by triggers on every
  insert/update/delete, and a table for the engine's serialized state. Triggers cover every
  write path (timer, edits, imports, Goodreads) without touching `lib/db/write.ts`. A flag
  suppresses the triggers while remote changes are applied, so nothing echoes back.
- **Records:** Book, Session (with its lap splits inside), Note, Setting, Hidden. The record
  name is the existing row id. Ids are already stable across devices (the seed's `b1` is the
  same book everywhere).

## Merge rules

| What | Rule |
|---|---|
| Sessions, notes | By id. The newer edit wins. A deletion beats an edit. |
| Book details | The most recent edit wins for the whole record. `meta`, including `meta.history`, travels intact. |
| Bookmark | Follows the newest session, the same rule `logSession` uses. A late-arriving older session never moves it backwards. |
| Settings | Per key, latest wins. |
| Live timer | Device-local, never synced. |
| Overlapping page ranges in one book | Flagged for the reader to resolve, never silently counted twice. |

## Setup only Jonah can do

- Apple Developer portal: enable iCloud (CloudKit) with container
  `iCloud.com.jonahrothman.marginalia` on the App ID. (Push Notifications only if silent
  pushes are added later.)
- Before release, deploy the CloudKit schema from development to production in the
  CloudKit dashboard. TestFlight and App Store builds use production; without this, sync
  silently does nothing for real installs. Add it to `appstore/CHECKLIST.md`.

## Testing

- Jest on Linux CI: the triggers (real SQL via `node:sqlite`), the mapping, the merge rules,
  and a two-database simulation (phone and iPad) including the offline phone-then-iPad case.
- This Mac: two simulators signed in to the same test Apple ID. Then Jonah's phone and iPad.
- The Android build used for Maestro has sync turned off.

## Order of work, one or more small commits each

1. `meta.history` survives every path in and out (`cleanMeta`, `BookMeta`), with tests.
   Prerequisite: sync would otherwise copy the loss to every device.
2. Migration 2: `updated_at`, tombstones, outbox triggers, engine state.
3. `lib/sync/`: mapping, merge rules, two-device simulation.
4. The Swift module, entitlements via app config.
5. Settings: iCloud status, last synced, flagged overlaps.
6. Simulators, then devices, then the CloudKit schema deploy.
7. App Store packet: privacy reasoning, iCloud in review notes, checklist.

## Status (2026-12-08)

Done, test-first, in Jest (`tests/sync/`): steps 1 to 3. Migration 2, `lib/sync/` (clock,
records, resolve, engine, overlaps) and a fake CloudKit (`tests/helpers/cloud.ts`). Nothing
in the app calls it yet.

Decided while building, beyond the brief:

- **No `updated_at` columns on the domain tables.** Versions live in `sync_outbox` (pending)
  and `sync_meta` (last agreed, deletions included), so the reading tables are unchanged.
- **Clock skew:** versions come from a hybrid clock (wall time, never behind anything already
  seen). An edit made after seeing another device's change always wins, whatever the clocks
  say; a device whose clock is years ahead can't make its edits permanent.
- **Applying never deletes and re-adds a row** (that would cascade away a book's notes).
- **A book deleted on one device while read on the other is kept**, with its sessions.
- **Records that can't apply yet** (a session before its book) wait in `sync_inbox` and are
  retried; one broken record never blocks a pull.
- **A different iCloud account on the device stops sync** (`accountChanged`) and mixes nothing.
- **Known trade-off:** in a true conflict the bookmark takes the further page, so an
  intentional move back made at the same moment as an edit elsewhere is lost.
- **The same book added separately on two devices** (different ids) is kept twice; offering
  to merge them is a follow-up.

Step 4 done (2026-12-08):

- `act()` stamps every write's version at the moment of the edit and tells the runner
  (`lib/sync/run.ts`: one round at a time, bursts folded into one, 2 s after the last edit).
- `lib/sync/live.ts` starts it after launch: on changes, on foreground, every minute while
  open, and once on the way to the background. Does nothing on web, in Expo Go, or in a
  build without the iCloud key (`lib/sync/native.ts` finds no module).
- `modules/marginalia-sync/`: Swift, `Cloud.swift` (an actor over CloudKit) and the Expo
  module. `app.plugin.js` sets the iCloud entitlement and the Info.plist key the module
  checks, together, so a build never has one without the other.
- **Why not `CKSyncEngine`:** it wants to own the sync loop (its own state, its own pending
  changes, delegate callbacks). The JS engine already does that work and is tested against
  the fake; plain fetch-by-token and save-if-unchanged map one to one onto `Transport` and
  onto the fake. It also drops the iOS 17 requirement (the floor stays Expo's 16.4).
- **No silent pushes yet**, so no background mode and no push entitlement. Changes from the
  other device arrive on launch, on foreground, or within a minute while open. Pushes can
  come later if that feels slow.
- **iCloud losing the zone** (data reset, or deleted in Settings): every device sends its
  whole library again at each row's last version (`resetSync`), so the merge still agrees.
  Local data is never touched.
- **Verified:** 418 Jest tests; the Swift type-checks against the iOS 26.2 SDK (Swift 5 and
  6 modes, Expo types stubbed); autolinking finds the module; prebuild writes the
  entitlement. **Not yet built as an app:** Expo SDK 58 needs Xcode 26.4+, this Mac has
  26.2, so the full build waits for an Xcode update or EAS (whose SDK 58 image is 27.1).

Step 5 done (2026-12-09, Claude Code overnight):

- Settings has an "iCloud sync" section (`components/SyncPanel.tsx`). Wording for every
  state lives in `lib/sync/status.ts` (`describeSync`, tested): off in a build without the
  module, checking, synced with "last synced N minutes ago" (from `synced_at` in
  `sync_state`, so it survives relaunching), waiting changes, offline, noAccount, restricted,
  accountChanged. The store gains `cloud`, set when `startCloudSync` finds the module.
- Overlaps are listed under it with both sessions. Tapping one opens the session sheet,
  where deleting it rolls the bookmark back as usual. "Keep both" stores the pair in a new
  setting, `overlaps_ok` (ids sorted, `a|b`), which syncs like any setting, so the other
  device stops flagging it too. Pairs whose sessions are gone are dropped when the next is kept.
- Until resolved, both sessions still count toward totals. The screen says so. Excluding
  flagged pairs from stats was not built.
- The data and About notes in Settings now say the library also goes to the reader's own
  iCloud, but only in a build that has the module.
- There is no on/off switch: the design is on by default with no prompt, and turning
  iCloud off for the app in iOS Settings shows as noAccount.
- **Still blocking a real build:** this Mac mini has no Xcode at all, and the Swift files
  of `modules/marginalia-sync/ios/` are not in git (the old unanchored `ios/` ignore rule;
  see the PR that fixes it).

Next, in order:
6. Two simulators, then the phone and iPad; CloudKit schema deployed to production.
7. App Store packet.
8. **Maestro end-to-end tests** on the Android emulator (nightly or on demand in CI): start a
   timer, lap, stop and log, edit and delete a session, import and export. Not started. The
   app has no Android target yet (`app.json` lists ios and web), so this begins by adding one
   with sync turned off.

## Not in scope

- iPad layouts. `supportsTablet` stays `false`; the iPad runs the iPhone layout for now.
- The web app on the mini. It does not sync; its library comes over once through import.
- Any account, sign-in, or server of ours.

## Coordination

Claude is building the Jest and CI layer in parallel. Sync tests are written for whatever
runner is on `main` when they land; whoever lands second ports them. Check `git log` before
starting a step.
