# Listing copy, draft 3 (Dec 24, 2026)

> **Superseded.** The final copy is [`../LISTING.md`](../LISTING.md), entered with [`../CONNECT-GUIDE.md`](../CONNECT-GUIDE.md).
> Kept for its history; `scripts/appstore-listing-check.mjs` now checks the final copy, not this file.

**Draft for Jonah to edit.** Nothing here has been entered in App Store Connect. The current
draft in `../LISTING.md` is left as it was; this file is the alternative that matches the
refreshed screenshots (timer, then more books a year, Discover, the streak, and speed over time). Pick per field.

Dec 24 changes: promotional text and the description now lead with the marketing angles from the
Dec 24 call (read faster, read more every year, habits and streaks, tracking books); the target-date
line is gone (the app no longer has a "Finish by" field); Discover and badges are named; the privacy
paragraph matches `../LISTING.md`, which already covers iCloud sync.

Limits are from Apple's product page guide and App Store Connect help (checked 2026-12-10):
name 30, subtitle 30, promotional text 170, keywords 100 bytes, description 4000. Counts below
were checked by script (`node scripts/appstore-listing-check.mjs`).

## App name (limit 30)

```
NightTurn
```

9 characters. Availability is still unchecked. If it is taken, the fallback that also adds
search words: `NightTurn: Reading Timer` (24).

## Subtitle (limit 30)

Recommended, 28:

```
Reading timer & pace tracker
```

Puts "reading", "timer", "pace" and "tracker" in an indexed field, which the keywords field
then does not need to repeat. Alternatives: `Timer, pace and finish dates` (28), or the current
`Reading timer and book log` (26).

## Promotional text (limit 170)

Recommended:

```
Time your reading, watch yourself get faster and finish more books every year. Streaks, goals and badges from your own sessions. No account, no ads.
```

The Dec 10 version said "Your library stays on your iPhone", which stops being the whole story once
iCloud sync ships, so it is dropped.

Can be changed any time without a new version. It does not affect search.

## Description (limit 4000)

The first sentence is the one people read without tapping "more" (Apple), so it says what the
app is. The feature list opens with the timer like the screenshots; after that it groups by feature, not
by frame order (Jonah's Dec 24 order: timer, books a year, Discover, streak, then the speed frames).

```
NightTurn shows you how fast you really read, and helps you read faster and read more. Start the timer when you open the book, tap Lap every ten pages, and it tells you your real pace, how much faster you are getting, and when you will finish.

It is built for reading in bed with one thumb: a dark screen, a very large Lap button that tells you which page to tap it at, and nothing else to fuss with.

TIME EVERY LAP
- Lap splits of 5, 10 or 20 pages, each measured against your usual pace
- A quiet word when you read your fastest 10 pages yet
- Pause, undo a lap, or restart one if you dozed off
- Jot a note or save a quote without leaving the timer
- If the app closes mid session, your timer is still there when you come back

SEE YOUR REAL PACE
- Seconds a page and pages a minute, from timed laps only
- How much faster you read now than when you started
- Records and personal bests, and every session against your average

GET QUICKER EVERY MONTH
- Pages a minute month by month, and your speed through each book
- Every session on one chart against your average

READ MORE EVERY YEAR
- A shelf of spines for your yearly goal that fills as you finish books, and the day you will reach it
- A finish date for the book you are reading, worked out from how you actually read
- Goals for books a year or pages a night
- A year in review

BUILD THE HABIT
- Your streak of nights in a row, and a calendar of the nights you read
- Badges for milestones: pages, nights, books, quicker sessions

DISCOVER YOUR NEXT BOOK
- What readers are reading this week, the next book in your series, more by authors you rated highly

YOUR BOOKS
- Shelves for Reading, Want to Read and Read, grouped by author or series
- Search by title, author or ISBN, pick your edition and cover, or add a book by hand
- Import your Goodreads library from its CSV file

HONEST NUMBERS
NightTurn does not make up statistics. When there is too little to go on, it says what it needs instead of guessing.

YOURS ALONE
There is no account, no server, no analytics and no advertising. Your library is stored on your iPhone and works without a connection. If you use iCloud, it also syncs through your own private iCloud, which nobody else can read. Searching for books, suggestions and new covers use Open Library, Google Books and Apple Books. Export everything whenever you like: a full backup, spreadsheets of your sessions and books, and your notes as a text file.
```

Every feature line is taken from the current `../LISTING.md` description or is visible in the
screenshots, or checked in the app code on `release/1.0.0` (pages a minute, the year in review, the
Goodreads import, Discover's shelves, badges); nothing new is claimed. The privacy paragraph is the
one in `../LISTING.md`.

## Keywords (limit 100 bytes)

99 bytes, assuming the recommended subtitle:

```
book,log,stopwatch,speed,pages,streak,habit,goals,journal,shelf,tbr,lap,library,finish,quotes,notes
```

Leaves out words already in the name and subtitle (reading, timer, pace, tracker), plurals of
words already there, the word "app", category names and other companies' names, as Apple asks.
If you keep the current subtitle instead, swap `log` for `pace` and `library` for `tracker`.
