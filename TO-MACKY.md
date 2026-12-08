# Marginalia is rebuilt

It typechecks, its tests pass, and it runs with your library in a browser preview. **It has
not run on an iPhone or a simulator** (this Mac has no Xcode), so treat your first launch on
the phone as the real first test.

## What you got

- The whole feature set: Tonight, the lap timer and recap, shelves, book pages, History,
  notes and quotes, Progress (Habit, Speed, Books with the 50 spines), Discover, Goodreads
  and backup import, four kinds of export, Settings.
- Everything in SQLite on the phone. The running timer is saved on every lap and on
  backgrounding, and a killed session is offered back.
- A static website: `/`, `/privacy`, `/support`.

## How to run it

All commands from this folder. Run `npm install` first if `node_modules` is missing.

**Try it on your iPhone today (no Apple account needed)**

    npx expo start --go

Install Expo Go from the App Store and scan the QR code. Phone and Mac must be on the same
network. Over Tailscale, start it with
`REACT_NATIVE_PACKAGER_HOSTNAME=<the mini's Tailscale address> npx expo start --go`.
The store listing says Expo Go supports SDK 58, but I could not test it, and it may ask you
to sign in.

**Do not make Expo Go your nightly reader.** It needs the Mac to load the app, and anything
you log there stays inside Expo Go. If you do log something, use Settings, Export everything,
and import that file into the real build later.

**Look at it on the Mac**

    npm run preview:app      # the app in a browser at http://localhost:8099
    npm run export:web       # the public website, into dist/

**Install it for real:** needs your Apple Developer account. See below.

## Two things about your data

1. **The Dec 6 session is not here.** It never left your phone. Either add it in History
   (the plus button, set the date to Dec 6), or let the web app sync and then import the
   newer `library.json` in Settings. Importing merges, adds nothing twice, and moves your
   bookmark forward. Do one or the other, not both, or it may be counted twice.
2. **Muse's nudges read the web app's data.** They will not see anything you log in the
   native app. Decide whether to drop them or have them read an export.

## App Store readiness

| Item | State |
|---|---|
| Bundle ID `com.jonahrothman.marginalia`, name Marginalia | done |
| `usesNonExemptEncryption: false` | done |
| Privacy manifest in app config | done |
| No permission prompts, no background modes | done (checked in config, not in a built app) |
| Icon 1024x1024, no alpha, square corners | done |
| iPhone only (`supportsTablet: false`) | done |
| `eas.json` with development, preview, production; remote versions | done |
| Production build leaves your personal library out | done |
| No analytics, ad or crash SDKs ("Data Not Collected") | done |
| Privacy and support pages written | done |
| **Host the website** | waiting on Jonah |
| **Confirm the site address** (`https://marginalia.jonahrothman.com` is a placeholder; change `lib/site.ts`). The in-app links fail until it is live | waiting on Jonah |
| **Make `support@jonahrothman.com` receive mail**, or change it in `lib/site.ts` | waiting on Jonah |
| **Read the privacy policy** and make sure you agree with it | waiting on Jonah |
| **Apple Developer Program membership** | waiting on Jonah |
| **Expo account, `eas login`, `eas init`** | waiting on Jonah |
| **Test on a real iPhone** (list below) | waiting on Jonah |
| **App Store Connect record**: check the name is free, category Books, age rating, description, privacy URL, support URL, App Privacy "Data Not Collected" | waiting on Jonah |
| Screenshots and listing packet (`appstore/`, see `TO-MACKY-APPSTORE.md`) | drafted |
| **Re-take screenshots on the phone** | waiting on Jonah |
| **Submit** | waiting on Jonah |

### Your steps, in order

    npm install -g eas-cli
    eas login
    eas init
    eas device:create                          # registers your iPhone
    eas build --profile preview --platform ios # includes your library

Open the install link on your phone (iOS will ask you to turn on Developer Mode under
Settings, Privacy and Security). For TestFlight and the store:

    eas build --profile production --platform ios
    eas submit --profile production --platform ios

A production build starts empty on a new install. AirDrop `seed/library.json` (or a newer
backup) to the phone and import it from Settings. The `development` profile builds a dev client for the iOS simulator,
which needs a Mac with Xcode.

### First test on the phone

- Start a timer, lap, lock the phone for a few minutes, come back. The time should be right.
- Force quit mid-session and reopen. It should offer the session back.
- Stop and log. The recap should appear cleanly over the tabs.
- In the stop, note and edit sheets, the main button should stay above the keyboard.
- Export everything, then import that file again. It should add nothing.
- Add a book from search, change its edition, pick a cover from Files.
- Turn text size up and VoiceOver on, and run the timer.

## Decisions worth knowing

- Days follow your phone's time zone, not New York.
- Custom covers come from Files, so the app asks for no permissions at all.
- Your library is bundled in preview builds. Do not hand a preview build to anyone else.
- Git is local only. Nothing was deployed, published or submitted.
- I did not write a session log in `agent-context/sessions/`, to stay inside this folder.

The rest are in `BUILD-LOG.md`.

## What I would do next

1. Fix whatever the first run on your phone turns up.
2. A Live Activity or lock screen timer, so you can see the lap without unlocking.
3. A reminder to export, or an automatic copy to a folder you choose in Files.
4. Ignore impossibly fast laps when awarding records. Today a mistyped page number can set a
   "fastest 10 pages" until you edit or delete that session.
5. Automated UI tests on a simulator for the timer flow.
