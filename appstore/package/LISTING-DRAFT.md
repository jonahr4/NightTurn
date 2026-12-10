# Listing copy, draft 2 (Dec 10, 2026)

**Draft for Jonah to edit.** Nothing here has been entered in App Store Connect. The current
draft in `../LISTING.md` is left as it was; this file is the alternative that matches the
refreshed screenshots (timer first, then pace, then progress over time). Pick per field.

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

148:

```
Time your reading in ten-page laps, watch your pace improve and know the night you'll finish. No account, no ads. Your library stays on your iPhone.
```

Can be changed any time without a new version. It does not affect search.

## Description (limit 4000)

The first sentence is the one people read without tapping "more" (Apple), so it says what the
app is. Feature list order follows the screenshots.

```
NightTurn is a stopwatch for your reading. Start it when you open the book, tap Lap every ten pages, and it tells you your real pace, how much faster you are getting, and the night you will finish.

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

KNOW WHEN YOU WILL FINISH
- A finish date worked out from how you actually read, with the reasoning shown
- Set a target date and see how many pages a night gets you there

KEEP THE HABIT
- A calendar of the nights you read, and your streak
- A shelf of spines that fills as you finish books, measured against a past year of your choosing
- Goals for books a year or pages a night
- A year in review

YOUR BOOKS
- Shelves for Reading, Want to Read and Read, grouped by author or series
- Search by title, author or ISBN, pick your edition and cover, or add a book by hand
- Import your Goodreads library from its CSV file

HONEST NUMBERS
NightTurn does not make up statistics. When there is too little to go on, it says what it needs instead of guessing.

YOURS ALONE
No account, no server, no analytics and no advertising. Your library is stored on your iPhone and works without a connection. Book search, suggestions and new covers use Open Library, and those lookups are the only thing the app sends. Export everything whenever you like: a full backup, spreadsheets of your sessions and books, and your notes as a text file.
```

Every feature line is taken from the current `../LISTING.md` description or is visible in the
screenshots, or checked in the app code on this branch (pages a minute, the year in review, the
Goodreads import); nothing new is claimed. One to recheck before submitting: the iCloud sync
work in progress would make "no server" and "the only thing the app sends" untrue once it ships
(see the Apple steps review of Dec 10).

## Keywords (limit 100 bytes)

99 bytes, assuming the recommended subtitle:

```
book,log,stopwatch,speed,pages,streak,habit,goals,journal,shelf,tbr,lap,library,finish,quotes,notes
```

Leaves out words already in the name and subtitle (reading, timer, pace, tracker), plurals of
words already there, the word "app", category names and other companies' names, as Apple asks.
If you keep the current subtitle instead, swap `log` for `pace` and `library` for `tracker`.
