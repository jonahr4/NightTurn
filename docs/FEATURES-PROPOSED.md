# Proposed features

Last checked 2026-12-20. Grounded in the app's vision and how Jonah actually reads: every night, in bed, one thumb,
10-page laps, obsessed with pace. Each has why it matters, rough effort, and risk to the house
rules (private, no accounts, no tracking, no new network features, real data only).

Already merged (not repeated here): notes pause the timer (#3), start from a book
(#8), yearly goal pacing (#10), habit lenses (#11), mislogged sessions (#12), time wheel
(#13), fore-edge progress (#14), covers view (#16), year in review (#17), custom appearance
(#18), ISBN scan (#19). Badges (#33), onboarding (#32) and words per minute (#27) are open PRs.

## Recommended next

### 1. Backup reminder (local only)
**Why:** your reading history is the whole value of the app, and it lives in one SQLite file
on one phone until iCloud sync ships (and sync is not a backup: a deletion syncs too).
Settings already exports JSON; nothing ever reminds you to.
**What:** remember when the last backup was exported. In Settings, "Last backup: 3 weeks
ago" above the export buttons; after 30 days with new sessions, a quiet line on Tonight
("It's been a month since your last backup") that goes away once you export or dismiss it.
**Effort:** small. **Risk:** none; no network, no new data leaves the phone.
**Status: done, merged as #25.**

### 2. Pace by time of night, and by book length
**Why:** you read late; the app already knows "After midnight 66.0 s/page, late at night
135 s/page" but shows it only as a small section. Answering "am I slower after midnight?"
and "do I read long books slower?" is exactly the pace curiosity the app is built around.
**Effort:** small to medium (data exists in `timeOfDay`). **Risk:** none. Needs enough
sessions; say so plainly when there aren't.

### 3. Lock Screen Live Activity for the running timer
**Why:** in bed, the phone locks between laps. A Live Activity with the lap clock and the
page to tap at keeps the timer visible without unlocking, and a Lap button on it.
**Effort:** large (a native widget extension in Swift; needs Xcode, which the mini lacks).
**Risk:** none to privacy. Blocked on Xcode.

### 4. Doze detection on stop
**Why:** falling asleep mid-lap ruins the pace stats; #12 now flags outliers after the
fact. Catching it at the moment is kinder: if the last lap is more than 3x your usual,
the stop sheet asks "Did you doze off? Count until page X at your usual pace."
**Effort:** small (timer and stop sheet). **Risk:** must never rewrite a time without your
tap. Real laps only stay real.

### 5. Reading-year comparison chart
**Why:** "improvement over time" across years, not months: this year's pace and nights
against last year's, month by month. Also the lead story for the App Store.
**Effort:** medium. **Risk:** only shows years with real sessions.

## Worth considering later

- **Home Screen widget** (streak, tonight's pages). Native; blocked on Xcode. Medium.
- **Chapter-aware laps**: lap at chapter ends instead of every N pages. Medium; changes
  what pace means per lap, so keep 10-page laps as the default.
- **Re-reads**: a second read of a book as its own entry with its own pace. Medium; schema change.
- **Shortcuts / Siri** "start reading" and "log 20 pages". Native. Medium.
- **Merge duplicate books** after sync (`docs/sync.md` already lists this). Medium.

## Not proposed

- Social features, sharing feeds, accounts, leaderboards: against the house rules.
- Recommendations from a server: Discover already uses Open Library locally.

## Research: Goodreads sync (research only, nothing built)

**Can NightTurn sign in to Goodreads and sync?** No, not in a supported way.
- Goodreads stopped issuing new developer API keys on December 8, 2020 and said it plans
  to retire the API. It disabled keys inactive for 30 days. I found no sign of a reversal
  as of late 2026; developers still ask about keys in its forum. New apps have no OAuth
  sign-in to use.
- Scraping the website with your session (reading pages logged in as you) breaks the
  Goodreads terms of use, is fragile, and would be a network and account feature, which the
  house rules rule out.

**What data can you get out?** The library export (desktop site only: My Books, Import and
export, Export Library) gives a CSV with title, author, ISBN, your rating, shelves,
**Date Read**, Date Added, Read Count, page count, review and private notes. NightTurn
already imports this (Settings, Import from Goodreads).

**Log times?** No. The export has no reading sessions, no progress updates and no durations.
Users report it doesn't even reliably include Date Read when a book was finished through
progress updates, and it has no Date Started. The progress updates you post ("page 120 of
380") live only on the site and in its RSS feeds for public profiles, without durations.

**What would be possible within the rules:**
1. Keep the CSV import (done). Perhaps add an "import again" that only adds what's new, so
   a periodic export from Goodreads works as a manual one-way sync. Small.
2. Export to Goodreads' CSV format so you can import NightTurn's shelves into Goodreads
   (Goodreads accepts CSV imports). Small, and no network: you move the file yourself.

Neither gives Goodreads reading times, because Goodreads never had them. Timed sessions are
the thing NightTurn records that Goodreads doesn't.

Sources: [Goodreads API deprecation thread](https://www.goodreads.com/topic/show/21788520-api-deprecation),
[Infodocket report, Dec 2020](https://www.infodocket.com/2020/12/13/report-goodreads-plans-to-retire-api-access-disables-existing-api-keys/),
[Goodreads forum: Date Read missing from export](https://www.goodreads.com/topic/show/19573750-date-read-missing-from-export-csv),
[Goodreads forum: export missing data](https://www.goodreads.com/topic/show/22563338-export-file-is-missing-data----how-to-fill-the-holes),
[2026 export guide](https://pickupreader.com/blog/how-to-export-goodreads-library-2026).
