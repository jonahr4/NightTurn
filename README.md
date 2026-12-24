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

> No account, no server, no analytics, no ads. Your library lives on your iPhone. Book searches and covers come from [Open Library](https://openlibrary.org), with [Google Books](https://developers.google.com/books) for exact editions, missing covers and a second set of ratings, and Apple's book search for publishers' cover art. Those lookups are the only thing the app sends.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | [React Native](https://reactnative.dev/) 0.88 with [Expo](https://expo.dev/) (SDK 58) |
| **Navigation** | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routing) |
| **Storage** | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/), with versioned migrations |
| **State** | [Zustand](https://zustand.docs.pmnd.rs/) |
| **Sync** | CloudKit private database, via a local Expo module in Swift (`modules/marginalia-sync`) |
| **Book Data** | [Open Library](https://openlibrary.org/developers/api), plus the [Google Books API](https://developers.google.com/books/docs/v1/using). Optional `EXPO_PUBLIC_GOOGLE_BOOKS_KEY` at build time: without it the Volumes API shares a public daily quota and the app falls back to Open Library when that runs out. Covers by ISBN need no key. A book's default cover is the publisher's artwork from the [iTunes Search API](https://performance-partners.apple.com/search-api) (no key), then Google's, then Open Library's. Goodreads closed its API in 2020, so the app links out for reviews. |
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
├── docs/                   # Design and sync write-ups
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

## Naming

The app is called **NightTurn**: bundle ID `com.jonahrothman.nightturn`, iCloud container `iCloud.com.jonahrothman.nightturn`. Some internals keep the old name, Marginalia: the local folder, the `marginalia-sync` module, the on-device database file and the `app` field in backup files. Renaming those would orphan existing data or break old backups.

---

## Docs

| File | What |
|------|------|
| [`docs/design.md`](docs/design.md) | The style guide every screen follows: colour, type, spacing, motion, haptics |
| [`docs/sync.md`](docs/sync.md) | How iCloud sync works: records, conflicts, deletes, and what was left out |
| [`appstore/`](appstore/) | Listing copy, privacy policy, review notes, screenshots and the submission checklist |

---

## License

Private. © 2026 [Jonah Rothman](https://github.com/jonahr4). All rights reserved.
