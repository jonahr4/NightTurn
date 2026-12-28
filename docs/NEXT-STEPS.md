# NightTurn: next steps and PR log

A running checklist. Tick items as they land and add a line to the PR log for every PR opened
or closed. Last updated **2026-12-20** against main at `f720f17` (main has not moved since the
#35 merge on Dec 15). Run commands from the repo folder.

Contents: [Open PRs](#1-open-prs) · [Road to the App Store](#2-road-to-the-app-store) ·
[Decisions](#3-decisions-waiting-on-jonah) · [PR log](#4-pr-log) ·
[Feature ideas](FEATURES-PROPOSED.md)

## 1. Open PRs

What each one is waiting on, in rough order of priority.

- [ ] **#33 Badges** (`feature/badges`). Mergeable with main, no conflicts.
  Jonah's Dec 20 comment, not yet addressed on the branch:
  - [ ] Keep the bounce when a badge opens, but make it less intense.
  - [ ] The ladder pills inside an opened badge (the percent steps) look weak; restyle them.
  - [ ] Progress, Within reach: the cards are unequal sizes and wider than the section below.
        Make them 3 across, or match the section below in size and style.
- [ ] **#32 Onboarding** (`feature/onboarding`). Round 2 pushed Dec 15 (`134b59d`) and covers
  every point of Jonah's Dec 15 feedback.
  - [ ] Jonah to answer the round 2 questions: does the cover wall button go to Add or Discover,
        a lap-size hint, the headline alternatives, and whether the dial is what he meant by
        "the lining of it with the books".
  - [ ] Small rebase onto main (one conflict, `lib/types.ts`).
  - [ ] Try it on a device (not tested on one yet).
- [ ] **#5 CI** (`overnight/ci`). Main has no `.github/workflows` yet.
  - [ ] Jonah: how often to run the Maestro nightly (nightly, weekly, or by hand). The repo is
        public now, so Actions minutes are free and cost is no longer the argument.
  - [ ] Drop the Android emulator job (Jonah, Dec 10: "this is ios only app").
  - [ ] Publish the results page with GitHub Pages (Jonah asked Dec 10; possible now the repo is public).
  - [ ] EAS build on tags: needs an Expo account and an `EXPO_TOKEN` secret (see step 6 below).
  - [ ] Rebase after those calls (one conflict, `.gitignore`).
- [ ] **#27 Words per minute** (`feature/wpm-scan`). Parked. Conflicts in 6 files that main has
  reworked since (`app.json`, `Icon.tsx`, `lib/db/write.ts`, `Book.tsx`, `RootLayout.tsx`,
  `Speed.tsx`). Rebase only when it is next.
- [ ] **#22 App Store mockups and draft package** (`overnight/mockups`). Parked as the last step.
  Still targets `overnight/rename` (merged as #20, branch never deleted), so it needs pointing at
  main. Its screens predate #31 and #35, so they need recapturing once a set is picked. Seven
  decisions are listed under [Decisions](#3-decisions-waiting-on-jonah).
- [ ] **#6 iCloud sync status** (`overnight/sync-settings`). Mostly superseded: main already has
  the sync status line (`lib/syncStatus.ts`) and `lib/sync/overlaps.ts`. Not on main: the screen
  to resolve overlapping sessions (`components/SyncPanel.tsx`). Five conflicting files.
  - [ ] Jonah: close it, or rebuild just the overlaps screen as a small new PR on main.
- [ ] **#24 This list** (`overnight/next-steps`). Documentation only. Keep open as the running
  checklist.

## 2. Road to the App Store

The original list from Dec 9, kept in order. `appstore/CHECKLIST.md` has the App Store half in
more detail.

- [x] **1. Commit the Swift iCloud module.** Done: #4 fixed the ignore rule and
  `modules/marginalia-sync/ios/` (`Cloud.swift`, `Records.swift`, the module, the podspec) is on main.
- [x] **2. Review and merge the first round of PRs.** Done: #2, #3, #4, #7 to #21, #23, #25, #26
  merged (see the [PR log](#4-pr-log)). What is still open is in section 1.
- [ ] **3. Install Xcode 26.4 or newer.** Not done: the Mac mini still has only the Command Line
  Tools (checked Dec 20). Needed for local builds, the simulator sync test (step 9), and any
  widget or Live Activity work. Skippable for EAS-only builds.

      sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
      sudo xcodebuild -license accept
      xcodebuild -runFirstLaunch
      xcodebuild -version                  # 26.4 or newer

  Then Xcode, Settings, Components: install an iOS Simulator runtime.
- [ ] **4. Apple Developer Program** (99 USD a year). Not confirmed done.
  developer.apple.com/programs/enroll. As an individual, your legal name shows as the seller.
- [ ] **5. Register the App ID, iCloud capability and container.** Blocked on step 4.
  - [x] Decide the IDs first. Done in #29: bundle ID `com.jonahrothman.nightturn`, container
        `iCloud.com.jonahrothman.nightturn`. These become permanent once registered.
  - [ ] Identifiers, +, iCloud Containers: `iCloud.com.jonahrothman.nightturn`.
  - [ ] Identifiers, +, App IDs: Explicit `com.jonahrothman.nightturn`, tick iCloud with CloudKit
        support, then Configure and tick the container.
- [ ] **6. Expo account and EAS.** Not done: `app.json` has no `extra.eas.projectId` yet.

      npm install -g eas-cli
      eas login
      eas init          # writes extra.eas.projectId into app.json; commit it

- [ ] **7. A build on your own iPhone.** Blocked on steps 4 to 6. Expo Go can't run the iCloud
  module or the barcode scanner.

      eas device:create
      eas build --profile preview --platform ios

  This build includes the seed library, so keep it to yourself. Check: barcode scan, Settings
  shows iCloud on, and the open PRs' "try on a device" items (#32, #33).
- [ ] **8. Deploy the CloudKit schema to production.** Blocked on step 7 having synced once.
  CloudKit Console, the container, Schema, Deploy Schema Changes. Skipping it breaks sync in
  TestFlight and App Store builds.
- [ ] **9. Sync test: two simulators, then iPhone and iPad.** Blocked on steps 3 and 8. Follow
  `docs/sync.md`. Use a test Apple ID on the simulators.
- [ ] **10. Website and support address.** Not done: `lib/site.ts` still has the placeholders
  `https://marginalia.jonahrothman.com` and `support@jonahrothman.com`.
  - [ ] Pick the real URL and address, then update `lib/site.ts`, `appstore/LISTING.md`,
        `appstore/PRIVACY.md`. `npm run export:web` builds `dist/`.
  - [ ] Add an iCloud line to the privacy policy before sync ships. `web/Privacy.tsx` still says
        data "is never transmitted". Suggested: "If iCloud is on, your library is also kept in
        your private iCloud account so your devices match. Only your Apple account can read it;
        we cannot."
- [ ] **11. App Store Connect record and listing.** Blocked on steps 4 and 10. Name NightTurn,
  bundle ID from step 5, then `LISTING.md`, `PRIVACY.md` (Data Not Collected), age rating,
  category Books, `REVIEW-NOTES.md`. Declare EU trader status (or ship outside the EU first).
- [ ] **12. Screenshots.** Tied to #22. Main's `appstore/screenshots` are from Dec 10, before the
  #31 and #35 UI changes, so they need recapturing either way.
- [ ] **13. TestFlight, then submit.** Blocked on steps 5 to 12.

      eas build --profile production --platform ios
      eas submit --profile production --platform ios

## 3. Decisions waiting on Jonah

- [x] Bundle ID: changed to `com.jonahrothman.nightturn` (#29).
- [x] Slug and scheme: now `nightturn`.
- [x] Icon variant: the crescent over an open book (#21, `appstore/icon/crescent-final`). The
      in-app mark uses the crescent too (`components/Mark.tsx`).
- [ ] The Settings tagline "For the pages you turn at night." is still an agent placeholder.
- [ ] Is the name NightTurn free in the App Store and clear of trademarks? Not checked.
- [ ] Your real reading history (`seed/library.json`, `seed/covers/`) is in the public repo.
      Confirm that is intended (flagged in the Dec 15 inventory).
- [ ] #22: which screenshot set ships (Lamplight, tilt, callout or paper).
- [ ] #22: frame 1 headline, "A stopwatch for your reading" or a benefit line.
- [ ] #22: keep the privacy frame? It stops being true once iCloud sync ships.
- [ ] #22: subtitle, `Reading timer & pace tracker` or `Reading timer and book log`.
- [ ] #22: use an App Store header image at all, and which one.
- [ ] #22: record a real preview video? Needs a device build.
- [ ] #22: delete the unpicked sets (about 24 MB) once one is chosen.
- [ ] #5 and #6: see their items in section 1.
- [ ] Goodreads: research only, nothing built. See [FEATURES-PROPOSED.md](FEATURES-PROPOSED.md).

## 4. PR log

Every PR on the repo, newest first. Checked means closed (merged or not). Add new PRs at the top.

- [x] **#35** Shared masthead on every tab, liquid glass bottom bars. *Merged Dec 15.* Jonah's UI pass. Also gave Discover the shared header (what #28 tried).
- [x] **#34** Tidy the repo for public view. *Merged Dec 15.* Design and sync docs moved to `docs/`; agent notes kept out of the repo.
- [ ] **#33** Badges as beige book pages. *Open.* Dec 20 feedback pending (section 1).
- [ ] **#32** First-run onboarding. *Open.* Round 2 waiting on Jonah; needs a small rebase.
- [x] **#31** Combine #10 + #15: goals pace, Within reach cards, Goals picker. *Merged Dec 15.* Replaced merging #10 and #15 separately.
- [x] **#30** Remove the stray `node_modules` link from main. *Merged Dec 15.* It blocked `git checkout main`.
- [x] **#29** Bundle ID and iCloud container become `com.jonahrothman.nightturn`. *Merged Dec 11.* Settles the bundle ID decision before Apple registration.
- [x] **#28** Discover: large-title header on iPhone. *Closed Dec 10, not merged.* No reason given on the PR; #35 later solved the Discover header.
- [ ] **#27** Words per minute from page photos (Beta). *Open.* Parked; 6 conflicting files.
- [x] **#26** Overnight report. *Merged Dec 9.* Summary of the Dec 9 overnight sessions.
- [x] **#25** Backup reminder (local only). *Merged Dec 10.* Feature idea 1 in FEATURES-PROPOSED.
- [ ] **#24** NEXT-STEPS and FEATURES-PROPOSED. *Open.* This document.
- [x] **#23** Durability: pace, milestones, year in review stay fast. *Merged Dec 10.* 904 ms to 1.4 ms at 40k sessions.
- [ ] **#22** App Store mockups and draft package. *Open.* Parked as the last step; 7 decisions.
- [x] **#21** New app icon: open book under an orange crescent. *Merged Dec 10.* Settled the icon decision.
- [x] **#20** Rename the app to NightTurn. *Merged Dec 10.* Branch `overnight/rename` still exists because #22 targets it.
- [x] **#19** Scan a book's barcode to add it. *Merged Dec 11.* Needs a device build to try (native scanner).
- [x] **#18** Appearance: a Custom option. *Merged Dec 11.*
- [x] **#17** Year in review. *Merged Dec 15.*
- [x] **#16** Books: a covers view. *Merged Dec 10.*
- [x] **#15** Within reach cards, quotes, Discover sections. *Merged Dec 15.* Landed through #31.
- [x] **#14** Progress bar as the book's fore-edge. *Merged Dec 10.*
- [x] **#13** History edit: native countdown wheel. *Merged Dec 10.*
- [x] **#12** Spot mislogged sessions. *Merged Dec 15.*
- [x] **#11** Habit: Pages and Nights lenses, paging months. *Merged Dec 15.* Nights later became Sessions.
- [x] **#10** Goals: yearly goal with dynamic pacing. *Merged Dec 15.* Landed through #31.
- [x] **#9** Speed: clearer comparisons and records. *Merged Dec 11.*
- [x] **#8** Start Reading from a book; editable page count. *Merged Dec 11.*
- [x] **#7** Fix the box around every selector's corners. *Merged Dec 9.*
- [ ] **#6** Settings: iCloud sync status, overlapping sessions. *Open.* Mostly superseded; close or cut down.
- [ ] **#5** CI on Linux runners. *Open.* Waiting on Jonah's CI calls.
- [x] **#4** Fix the ignore rule that hid the Swift iCloud module. *Merged Dec 9.* Road step 1.
- [x] **#3** Notes pause the timer. *Merged Dec 9.*
- [x] **#2** Timer: seconds a page counts only pages read. *Merged Dec 9.* Replaced #1.
- [x] **#1** Timer pace fix (first version). *Closed Dec 9, not merged.* Superseded by #2, ported onto newer main.
