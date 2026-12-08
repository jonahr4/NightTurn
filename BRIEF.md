# Marginalia, rebuilt as a real app

I am Jonah. I have a reading tracker called Marginalia that I use every night. Right now it is a web app (the winning build from a three-way agent competition) running on my Mac mini, and I open it on my phone through a Tailscale link. It works, but the structure is fragile: all my data lives in one JSON file on the mini, the phone keeps an outbox that syncs when it can reach the server, and a session I logged on Dec 6 never made it off my phone. I want the real thing now: a native iOS app, built properly, that can eventually go on the App Store.

Rebuild Marginalia as a complete React Native + Expo app. This is not a one-for-one port. Keep the intent and the feature set, rethink the implementation with best mobile practices, and make your own design and architecture decisions where the brief does not pin them down. I would rather have a polished, coherent app than a faithful copy of a web UI.

## Study the reference first

The existing app is in `../claude-plus`. Read its `README.md`, `ROUND2-BRIEF.md` and `ROUND3-BRIEF.md`, and skim `public/core.js` (the reading logic: pace, streaks, estimates, records) and `public/` screens to understand exactly what it does. My real library is copied into `./seed/library.json` in this directory: that data is the test fixture and the migration source. Never modify anything in `../claude-plus`.

## The intent (this matters more than any single feature)

- A private reading stopwatch and record for one person: me. Used one-handed, at night, in bed, half asleep.
- The timer with lap splits is the heart of it. Everything else exists to make me want to read tomorrow: my pace, my streak, how far through a book I am, when I will finish.
- I read 50 books in 2020 and stalled for years. The "Reading like 2020" benchmark (50 books) is the emotional core of the Progress section.
- Honest numbers: the web app never invents stats. With little data it says so. Estimates carry their reasoning. Keep that character.
- Private by design: no accounts, no server, no analytics, no ads, nothing leaves the phone except Open Library lookups for book metadata.

## Feature set (build the complete app, not a skeleton)

- **Tonight / Home:** current book(s), todays numbers, streak, target/finish line, a big obvious way to start the timer.
- **Timer:** start/pause/resume/stop, lap splits at a chosen lap size (default 10 pages) with the Lap button showing which page to tap it at, live pace, a lap that beats my fastest 10 pages says so, undo, add a note, restart. After Stop, a recap: pages, time, pace vs usual, records, streak, book progress, new finish estimate.
- **Shelves:** Currently Reading, Want to Read, Read. Group by author or series. Star ratings. Add a book by searching Open Library (title/author/ISBN) with edition and cover choice, or by hand. Edit book details, change edition/cover.
- **Book page:** progress, finish estimate and time-left, pace chart for the book, its sessions, notes, description, series position, other books by the author/series on my shelves. Finishing a book offers the next in the series or next on my list.
- **History:** every session, editable (pages, time; editing clears splits the way the web app does), deletable with progress rolled back correctly.
- **Notes and quotes:** attachable from the timer, a session, a book, or History.
- **Progress, three views:**
  - Habit: current and longest streak, weeks running, calendar (month / 17 weeks / year, tap a day for its sessions), pages or nights by month, nights per week.
  - Speed: then vs now (% faster), records, best-pace history, month vs month, speed through a book, book vs book, pace by time of day (only claimed with enough data).
  - Books: the 50-spine "Reading like 2020" shelf that lights up as I finish books, books per year/month, goals (books a year, pages a night) with projections, milestones, year in review.
- **Discovery:** picks from my own shelves (next in series, more by authors I rate well, similar subjects; low-rated books do not count, "not for me" hides a pick), plus Open Library search and genre browsing. Cards show how long a book would take at my pace.
- **Import:** (1) my existing `seed/library.json` on first run, so my real history is just there; (2) a Goodreads CSV import keeping series, ISBN, reviews. Importing must be idempotent.
- **Export:** everything as JSON, sessions and library as CSV, notes as Markdown, from Settings. This is my durability guarantee: my data is never trapped.
- **Settings:** goals, lap size, the 2020 benchmark (year and book count), privacy policy and support links, export.

## Architecture (the durability fix is the point of this rebuild)

- Expo SDK 58 with TypeScript from the first commit (if SDK 58 tooling fights you specifically, SDK 57 is an acceptable fallback with the same architecture; note it in the build log). Pin with `npx expo install`; `npx expo install --check` and `npx tsc --noEmit` must pass.
- Expo Router with the native tab bar (NativeTabs) and Stack. Routes in `app/`, components/hooks/lib outside it. Continuous Native Generation: native config lives in app config and config plugins, never hand-edited `ios/` files.
- **Storage: `expo-sqlite`.** Books, sessions and laps are relational, queryable data. Schema with indexes, transactions, and versioned migrations from day one. SQLite is the single source of truth; the UI reads and writes it directly. No sync engine, no server, no AsyncStorage for domain data (MMKV only for tiny prefs if you need it at all).
- **Timer durability:** the live timer is never a ticking counter in state alone. Persist a session-in-progress record (book, start timestamp, splits so far) on every lap and whenever the app backgrounds; compute elapsed from stored timestamps. If the app is killed mid-session, relaunching offers to resume or save it. No background modes: timestamps do the work.
- Lists use FlashList. Ephemeral UI state (the running timer display) in Zustand or context; the DB stays the truth.
- Only network traffic: Open Library (keyless) for search, metadata and covers. Cache covers locally like the web app does. The app must work fully offline forever; discovery just degrades.

## Design (use the skills installed on this machine)

Installed for you: the Expo plugin skills, Anthropic frontend-design, the Mobile Taste skills (mobile-taste, mobile-design-system, mobile-nav-plan, mobile-design-review), and Vercel react-native-skills. Use them, in this order of authority:

1. Run the Mobile Taste flow first: write the app read and `MOBILE-DESIGN.md`, and plan navigation before screens. `MOBILE-DESIGN.md` is the single style authority for the whole build; every screen follows it.
2. frontend-design for visual direction and self-critique.
3. Expo skills for native patterns and motion (Reanimated, gestures, haptics where they earn it).
4. Vercel react-native-skills for performance rules.

Keep the current apps identity, it is already mine: warm dark ink background, cream/paper text, one orange accent, serif display type for titles and numbers, the mark is a capital M with an asterisk, like a note in a margin (the icon artwork is in `../claude-plus/public/icon-512.png`). Dark-first because I read at night. It should feel like a beautiful native iOS app, not a web page in a shell: real tab bar, native gestures, sheets that pull down to close, 44pt minimum targets, Dynamic Type, VoiceOver labels on everything, especially the timer.

## Web counterpart (same repo)

Expo Router web with static export (`web.output: "static"`, `npx expo export -p web` must succeed). Pages:

- `/` a simple landing page for Marginalia.
- `/privacy` the full privacy policy. For a collects-nothing app it must say plainly: Marginalia collects no data; all reading data is stored only on the device and never transmitted; no third parties or SDKs receive data; deleting the app deletes the data; books and sessions can be deleted in-app. This URL goes in App Store Connect and is linked from inside the app (open the hosted page, do not bake policy text into the binary).
- `/support` a support page with an FAQ and a contact email (use support@jonahrothman.com as the placeholder).

No trackers or analytics on these pages. Favicon from the app icon.

## iOS compliance (build submission-ready; do not submit)

- Bundle ID `com.jonahrothman.marginalia`, name Marginalia.
- `ios.config.usesNonExemptEncryption: false` in app config (no custom crypto anywhere).
- Declare `ios.privacyManifests` in app config so the PrivacyInfo.xcprivacy generates correctly.
- Zero system permissions. No `NS...UsageDescription` keys for things the app does not use.
- No background modes of any kind.
- App icon: 1024x1024, no alpha channel, no rounded corners (derive it from the existing artwork at full size).
- `supportsTablet: false` unless you build real iPad layouts.
- eas.json with development (dev client, simulator), preview (internal) and production (autoIncrement) profiles, `appVersionSource: "remote"`. EAS login and an Apple Developer account are mine to provide later; leave the config correct and document what I need to do. Do not create accounts, do not submit anything anywhere, do not publish the web export.
- App Privacy answers for this app are "Data Not Collected"; keep them true by shipping zero analytics/crash/ad SDKs.

## Process

- Work only inside this directory. Initialize git and commit in small, sensible steps.
- Port the reading logic (pace, streaks, records, finish estimates, the estimate honesty rules) from `../claude-plus/public/core.js`, and unit-test it against `seed/library.json`: the totals for my real data must match the web apps (Red Rising: 4 sessions, 75 pages, 5091 seconds before Dec 6).
- Keep `BUILD-LOG.md` as you go: decisions, fallbacks, anything you changed from this brief and why.
- Verify before you finish: typecheck passes, web export builds, tests pass, and the app boots (Metro/web) with the seed data imported.
- Finish with `TO-MACKY.md`: what you built, how I run it, the App Store submission-readiness checklist with each item marked done or waiting-on-Jonah, the decisions you made, and anything you would do next with more time.

One more thing: you are Sonnet on an overnight run. Pace yourself, build the whole thing, and leave it in a state I can open in the morning and actually use.

## Added by Jonah after the brief was written (same night)

- Do NOT set anything up on Vercel or deploy anything anywhere. The web counterpart is built and exported locally only.
- Keep this project completely independent from my real accounts and services. No git remotes. If anything ever goes to GitHub it will be through a separate bot account arranged by me, so keep git local-only.
- Do not modify anything real: ../claude-plus, its data, and everything outside this directory stay untouched.
