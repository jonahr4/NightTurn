# NightTurn: what only Jonah can do

In order. Each step says what it is blocked on. Written 2026-12-09 against main at `3b57268`
plus the open PRs. `appstore/CHECKLIST.md` has the App Store half in more detail; this list is
the whole road, sync included. Run commands from the repo folder.

## 1. Commit the Swift iCloud module (5 minutes) - blocked on: the Mac that has the files

The Swift half of the sync module (`modules/marginalia-sync/ios/`: `Cloud.swift`, the module
Swift file, the podspec) was never committed: an unanchored `ios/` in `.gitignore` hid it.
It is not on GitHub and not on the Mac mini. PR #4 fixes the ignore rule. Then, on the
machine where you wrote the Swift:

    git checkout main && git pull        # after merging #4
    git add modules/marginalia-sync/ios
    git status                           # expect Cloud.swift, the module .swift, the .podspec
    git commit -m "Add the Swift half of the iCloud module"
    git push

Until this is done, every build from GitHub (EAS, CI) has the iCloud entitlement but no
module, and sync silently does nothing.

## 2. Review and merge the PRs (an evening) - blocked on: nothing

Suggested order (each PR body has screenshots and what was verified):

1. **#4** gitignore (then step 1 above).
2. **#20** NightTurn rename, then **#21** icon (pick a variant), then **#22** mockups (stacked on #20).
3. **#2** timer pace fix, **#3** notes pause the timer, **#7** selector corners.
4. Feedback items: #8, #9, #10, #11, #12, #13, #14, #15, #16, #17, #18, #19 (ISBN scan).
5. **#6** Settings sync status. **#5** CI (see its latest e2e result first).

They were each branched from the same main, so later merges may need small conflict fixes
in shared screens (Tonight, Settings, Progress). Merge one, then rebase the next.

## 3. Install Xcode (1 to 2 hours, mostly download) - blocked on: disk space, your Apple sign-in

**The Mac mini has no Xcode at all**, only the Command Line Tools (`xcode-select -p` prints
`/Library/Developer/CommandLineTools`; no `Xcode.app` anywhere). `ADDENDUM-SYNC.md` says the
machine you built on has 26.2; Expo SDK 58 needs **Xcode 26.4 or newer**.

1. Mac App Store, search Xcode, Get (or developer.apple.com/download for a specific version).
2. Then:

        sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
        sudo xcodebuild -license accept
        xcodebuild -runFirstLaunch
        xcodebuild -version                  # 26.4 or newer

3. Xcode, Settings, Components: install an iOS Simulator runtime.

Skippable if you build only with EAS (step 6), but the two-simulator sync test (step 9)
needs it.

## 4. Apple Developer Program (99 USD a year; often a day or two) - blocked on: payment, ID

developer.apple.com/programs/enroll. Two-factor Apple Account, legal name, card, sometimes
photo ID. As an individual, your legal name shows as the seller.

## 5. App ID, iCloud capability, container (15 minutes) - blocked on: step 4

developer.apple.com/account, Certificates, IDs & Profiles:

1. **Identifiers, +, iCloud Containers**, Continue. Description `NightTurn`, identifier
   `iCloud.com.jonahrothman.marginalia`. Register. (Containers can never be renamed or
   deleted, which is why it keeps the old name.)
2. **Identifiers, +, App IDs, App**, Continue. Description `NightTurn`, Bundle ID
   **Explicit** `com.jonahrothman.marginalia`. Under Capabilities tick **iCloud**, choose
   **Include CloudKit support**. Register.
3. Open the new App ID, iCloud, **Configure** (or Edit), tick
   `iCloud.com.jonahrothman.marginalia`, Continue, Save.

**Decide first:** the bundle ID can only change before this step. After the App ID and the
App Store Connect record exist it is permanent. Keeping `marginalia` is harmless; customers
never see it.

## 6. Expo account and EAS (15 minutes; free tier) - blocked on: an Expo account

    npm install -g eas-cli
    eas login
    eas init          # writes extra.eas.projectId into app.json; commit it

Signing team: EAS asks for your Apple sign-in on the first iOS build and manages the
certificate and profile. If you build locally with Xcode instead, set your team in Xcode,
Signing & Capabilities after `npx expo prebuild -p ios` (never commit `ios/`).

## 7. A build on your own iPhone (about 30 minutes) - blocked on: steps 1, 4, 5, 6

Expo Go can't run the iCloud module or the barcode scanner (both are native). Use a real build:

    eas device:create                            # register the phone, follow the link on it
    eas build --profile preview --platform ios   # installs from the link EAS gives you

This build includes your seed library, so keep it to yourself. Run the test list in
`TO-MACKY.md`, plus: scan a book's barcode (Add a book, Scan the barcode), and Settings,
iCloud shows on.

## 8. Deploy the CloudKit schema to production - blocked on: step 7 having synced once

The development schema is created the first time a development build saves records.
icloud.developer.apple.com, CloudKit Console, the container, **Schema**, check the record
types and indexes look right, **Deploy Schema Changes** to Production. TestFlight and App
Store builds talk to Production; skipping this makes sync fail there with schema errors.

## 9. Sync test: two simulators, then iPhone and iPad - blocked on: steps 3 and 8

Follow `ADDENDUM-SYNC.md` step 6. Sign both simulators into a **test** Apple ID (Settings,
sign in), not your own. Read on one, check it arrives on the other within a minute; overlap
two sessions on purpose and resolve it in Settings (PR #6). Then the phone and an iPad on
your own Apple ID.

## 10. Website and support address (1 to 2 hours) - blocked on: a host, DNS

`https://marginalia.jonahrothman.com` and `support@jonahrothman.com` are placeholders.
Pick the real ones (a NightTurn address?), put them in `lib/site.ts`, then
`appstore/LISTING.md` and `appstore/PRIVACY.md`. `npm run export:web` builds `dist/`; any
static host where `/privacy` and `/support` resolve works.

**The privacy policy needs a line about iCloud sync before you ship sync.** It says data
"is stored only on your device and is never transmitted". With sync on, the library also
goes to your own private iCloud database, which you can't read (so App Privacy can stay
"Data Not Collected", by Apple's definition). Suggested sentence for `web/Privacy.tsx`:
"If iCloud is on, your library is also kept in your private iCloud account so your devices
match. Only your Apple account can read it; we cannot."

## 11. App Store Connect record and listing (an hour) - blocked on: steps 4, 10

appstoreconnect.apple.com, Apps, +, New App. Name **NightTurn** (check it's free; fallbacks
in `LISTING.md`), English (U.S.), bundle ID from step 5, SKU `marginalia-ios`. Then paste
`LISTING.md`, privacy answers from `PRIVACY.md` (Data Not Collected), age rating, category
Books, review notes from `REVIEW-NOTES.md`.

**EU trader status:** App Store Connect, Business (or Users and Access on older layouts),
Digital Services Act. Declare whether you're a trader. A free app with no business behind it
can usually declare non-trader; a trader's address and phone are shown publicly in the EU.
If unsure, ship outside the EU first (Pricing and Availability).

## 12. Screenshots - blocked on: your decision on showing your real reading

PR #22 has three mockup directions. Every number in them is your real reading (the seed
library). Decide whether that's fine to publish. If not, the cleanest honest option is to
read a few nights in a fresh install on a test device and capture that. Do not invent data.

## 13. TestFlight, then submit - blocked on: steps 5 to 12

    eas build --profile production --platform ios
    eas submit --profile production --platform ios

Install from TestFlight; it should start empty (production builds leave out the seed).
Run the walkthrough in `REVIEW-NOTES.md`, then submit for review in App Store Connect.

## Decisions waiting on you

- Keep the bundle ID `com.jonahrothman.marginalia`? (before step 5)
- Which icon variant (#21)? Should the in-app wordmark use the crescent instead of the asterisk?
- The Settings tagline "For the pages you turn at night." (#20) is a placeholder of mine.
- Which mockup direction (#22), and real data or a fresh test library?
- Is the name NightTurn free in the App Store and clear of trademarks? (not checked)
- Slug and scheme stay `marginalia`? (easy to change before `eas init`)
- Goodreads: see the research in `FEATURES-PROPOSED.md`. Nothing was built.
