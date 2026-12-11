<p align="center">
  <img src="assets/icon.png" width="120" alt="NightTurn Icon" />
</p>

<h1 align="center">NightTurn</h1>

<p align="center">
  <strong>A Reading Timer and Book Log for iPhone</strong><br/>
  Built with React Native & Expo
</p>

<p align="center">
  <em>Not on the App Store yet.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-iOS-blue?logo=apple" alt="Platform" />
  <img src="https://img.shields.io/badge/react_native-0.88-61DAFB?logo=react" alt="React Native" />
  <img src="https://img.shields.io/badge/expo-58-000020?logo=expo" alt="Expo" />
  <img src="https://img.shields.io/badge/sqlite-on_device-003B57?logo=sqlite" alt="SQLite" />
  <img src="https://img.shields.io/badge/typescript-6.0-3178C6?logo=typescript" alt="TypeScript" />
</p>

---

## Screenshots

<p align="center">
  <img src="appstore/screenshots/iphone-6.3/01-tonight.png" width="180" />
  <img src="appstore/screenshots/iphone-6.3/02-timer.png" width="180" />
  <img src="appstore/screenshots/iphone-6.3/03-book.png" width="180" />
  <img src="appstore/screenshots/iphone-6.3/04-speed.png" width="180" />
</p>
<p align="center">
  <img src="appstore/screenshots/iphone-6.3/05-shelf.png" width="180" />
  <img src="appstore/screenshots/iphone-6.3/06-books.png" width="180" />
</p>

---

## Features

| Feature | Description |
|---------|-------------|
| **Lap Timer** | Start it when you open the book, tap Lap every 5, 10 or 20 pages, and stop when you put it down. A big one-thumb Lap button made for reading in bed. |
| **Real Pace** | Seconds a page from timed laps only, measured against your usual pace, with a quiet note when you read your fastest 10 pages yet. |
| **Finish Date** | How long the rest of the book will take you, worked out from how you actually read, with the reasoning shown. |
| **Tonight** | Your current book, pages and time today, your night streak, and a progress bar drawn as the book's fore-edge. |
| **Notes & Quotes** | Jot a note or save a quote without leaving the timer. The timer pauses while you write. |
| **Progress** | A calendar of the nights you read, pace then and now, records, goals, and a year in review. |
| **The Shelf** | A row of spines that fills as you finish books, measured against a past year of your choosing. |
| **Shelves & Search** | Reading, Want to Read and Read, grouped by author or series. Search by title, author or ISBN, and pick your edition and cover. |
| **Import & Export** | Import a Goodreads CSV or a backup. Export a full backup, spreadsheets of sessions and books, and your notes as text. |
| **Crash-Safe Sessions** | The running timer is saved on every lap and when the app goes to the background. A killed session is offered back. |
| **iCloud Sync** | Your library syncs between your own devices through your private iCloud database, with no account or server of ours. |

> No account, no server, no analytics, no ads. Your library lives on your iPhone. Book searches and covers come from [Open Library](https://openlibrary.org), and those lookups are the only thing the app sends.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | [React Native](https://reactnative.dev/) 0.88 with [Expo](https://expo.dev/) (SDK 58) |
| **Navigation** | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing) |
| **Storage** | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/), with versioned migrations |
| **State** | [Zustand](https://zustand.docs.pmnd.rs/) |
| **Sync** | CloudKit private database, via a local Expo module in Swift (`modules/marginalia-sync`) |
| **Book Data** | [Open Library](https://openlibrary.org/developers/api) |
| **Charts** | [react-native-svg](https://github.com/software-mansion/react-native-svg) |
| **Testing** | [Jest](https://jestjs.io/) with jest-expo |
| **Build** | [EAS Build](https://docs.expo.dev/build/introduction/) |
| **Language** | TypeScript |

---

## Architecture

```
├── app/                    # Expo Router routes only
│   ├── (tabs)/             # Tonight, Books, History, Progress, Discover
│   ├── timer.tsx           # The lap timer
│   ├── book/[id].tsx       # Book page
│   └── ...                 # Sheets: start, stop, note, recap, settings
├── screens/                # The screens the routes render
├── components/             # Reusable UI (Cover, Spines, Calendar, PageEdge, charts)
├── hooks/                  # useAsync, useKeyboardHeight
├── theme/                  # Design tokens: ink, cream type, the orange accent
├── lib/                    # Reading logic (timer, stats, trends, insights, imports)
│   ├── db/                 # SQLite schema, migrations, reads and writes
│   ├── sync/               # iCloud sync engine: outbox, clock, merge, resolve
│   └── store.ts            # Zustand store
├── modules/
│   └── marginalia-sync/    # Native CloudKit transport (Swift)
├── web/                    # The public website: landing, privacy, support
├── seed/                   # First-run library, left out of production builds
├── appstore/               # Listing, screenshots, icon, privacy and review notes
└── tests/                  # Jest tests
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 22+
- [Expo Go](https://apps.apple.com/app/expo-go/id982107779) on an iPhone, for quick testing
- Xcode 26.4+ (only for native builds; Expo SDK 58 needs it)

### Setup

```bash
npm install

# Tests and types
npm test                 # Jest: reading logic, database, sync, catalogue
npm run typecheck

# Run it on your iPhone with Expo Go (scan the QR code)
npx expo start --go

# The app in a browser, for development only
npm run preview:app

# The public website, into dist/
npm run export:web
```

Expo Go can't load the local native modules, so iCloud sync does nothing there. Use a development build to test sync.

### Building for Production

```bash
eas build --profile preview --platform ios      # internal build, includes the seed library
eas build --profile production --platform ios   # App Store build, starts empty
eas submit --profile production --platform ios
```

A production build starts with an empty library. Import a backup from Settings.

---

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

---

## Naming

The app is called **NightTurn**. The repo, folders, bundle ID (`com.jonahrothman.marginalia`), iCloud container and internal identifiers keep the old name, Marginalia, on purpose.

---

## Docs

| File | What |
|------|------|
| `TO-MACKY.md` | Status and how to run it |
| `BUILD-LOG.md` | Decisions |
| `MOBILE-DESIGN.md` | Style |
| `ADDENDUM-SYNC.md` | iCloud sync design |
| `ADDENDUM-TESTING-CI.md` | Testing and CI plan |
| `appstore/` | App Store listing and checklist |

---

## License

Private. © 2026 [Jonah Rothman](https://github.com/jonahr4). All rights reserved.
