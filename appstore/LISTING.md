# App Store listing (final copy for 1.0.0, Dec 24, 2026)

The source of truth for every field. **To enter it, follow [`CONNECT-GUIDE.md`](CONNECT-GUIDE.md)**, which has the same text in
dashboard order. Keyword reasoning is in [`KEYWORDS.md`](KEYWORDS.md). After any edit run
`node scripts/appstore-listing-check.mjs`: it checks Apple's limits, repeated keywords, em dashes, and that the guide matches.
Add `--live` to check that the web addresses load.

Limits are from Apple's App Store Connect Help, read 2026-12-24. Language: English (U.S.).

## App name (limit 30 characters)

```
NightTurn: Reading Timer
```

The name under the icon stays NightTurn. A US App Store search on 2026-12-24 found no app called NightTurn, but only App Store
Connect can confirm a name is free. Prefer the bare name? Use all three fields of the alternative set below, not just one.

## Subtitle (limit 30 characters)

```
Book tracker, pace & streaks
```

## Keywords (limit 100 bytes)

```
log,journal,speed,habit,goal,tbr,bookshelf,stats,diary,library,list,page,note,quote,faster,calendar
```

## Alternative app name (limit 30 characters)

The bare-name set, closest to PR #45's draft 3.

```
NightTurn
```

## Alternative subtitle (limit 30 characters)

```
Reading timer & pace tracker
```

## Alternative keywords (limit 100 bytes)

```
log,journal,speed,habit,goal,tbr,bookshelf,stats,diary,library,list,page,note,quote,faster,streak
```

## Promotional text (limit 170 characters)

```
Time your reading, watch yourself get faster and finish more books every year. Streaks, goals and badges from your own sessions. No account, no ads.
```

Unchanged from draft 3. It can be edited any time without a new version, and it does not affect search.

## New Year promotional text (limit 170 characters)

Optional, for a launch between late December and the end of January.

```
Set your 2027 reading goal and fill a shelf with a spine for every book you finish. Time each session, see your real pace and keep your streak going.
```

## Description (limit 4000 characters)

```
NightTurn shows you how fast you really read, and how much faster you are getting. Start the timer when you open a book, tap Lap every ten pages, and see your real pace, your streak and when you are likely to finish.

It is built for reading in bed with one thumb: a dark screen, a very large Lap button that tells you which page to tap it at, and nothing else to fuss with.

TIME EVERY LAP
- Lap splits of 5, 10 or 20 pages, each measured against your usual pace
- A quiet word when you read your fastest 10 pages yet
- Pause, undo a lap, or restart one if you dozed off
- Jot a note or save a quote without leaving the timer
- If the app closes mid session, your timer is still there when you come back

SEE YOUR REAL PACE
- Seconds a page and pages a minute, from timed sessions only
- How your latest sessions compare with your first
- Your speed month by month, and through each book
- Records, and every timed session on one chart against your average

READ MORE EVERY YEAR
- A shelf with a spine for every book of your yearly goal, filling up as you finish them
- An estimated finish date for the book you are reading, worked out from how you actually read
- Goals for books a year or pages a night
- A year in review

BUILD THE HABIT
- Your streak of nights in a row, and a calendar of the nights you read
- Badges for pages, hours, nights, streaks and finished books

FIND YOUR NEXT BOOK
- What readers on Open Library are reading this week
- The next book in your series, and more by authors you like
- Suggestions that share a subject with books you have read

YOUR BOOKS
- Shelves for Reading, Want to Read and Read
- Search by title, author or ISBN, scan a barcode, or add a book by hand
- Pick your own edition and cover
- Import your Goodreads library from its CSV file

HONEST NUMBERS
NightTurn does not make up statistics. When there is too little to go on, it says what it needs instead of guessing.

YOURS ALONE
There is no account, no analytics and no advertising. Your library is stored on your device, and the timer and your stats work without a connection. If you use iCloud, your library also syncs between your iPhone and iPad through your own private iCloud, which we cannot read. Book search, suggestions and covers come from Open Library, Google Books and Apple Books, and need a connection. Export everything whenever you like: a full backup, spreadsheets of your sessions and books, and your notes as a text file.
```

Changes from draft 3: it no longer promises to make you read faster (it shows whether you are), finish dates are called
estimates, barcode scanning and iPad are in, and the privacy paragraph says what needs a connection. "No server" is gone because
iCloud and the book catalogues are servers, just not ours.

## Support URL (web address)

```
https://nightturn.jonahrothman.com/support
```

Live. The email address on it does not work yet: TODO 2 in the guide.

## Marketing URL (web address)

```
https://nightturn.jonahrothman.com
```

Live. It says "Coming soon to the App Store"; swap that for Apple's badge after launch.

## Privacy policy URL (web address)

```
https://nightturn.jonahrothman.com/privacy
```

Live, but an older version than the app needs: TODO 3 in the guide.

## Copyright (no stated limit)

```
2026 Jonah Rothman
```

Apple adds the copyright symbol itself.

## What's New (limit 4000 characters)

```
The first version of NightTurn.

- A reading timer with laps of 5, 10 or 20 pages
- Your real pace, and how it changes month by month
- Streaks, badges, and goals for books a year or pages a night
- Discover, for finding your next book
- Goodreads import, and iCloud sync between iPhone and iPad
```

App Store Connect does not show this field for a first version. Use the text for TestFlight or a launch post.

## Categories

| Field | Choice | Why |
|---|---|---|
| Primary | **Books** | 17 of the 18 trackers and timers checked list Books first, so that is where readers browse |
| Secondary | **Productivity** | It is a timer with goals. Bookmory, Bookology, Basmo and Bookshelf make the same choice |

Apple describes Books as "extensive interactivity for content that is traditionally offered in printed form". A tracker is a loose
fit, but an accepted one, going by the apps above. If App Review objects, swap the two.

## Age rating

**Result: 9+.** This changes the earlier 4+ draft. The app has no accounts and no public user content, but Discover shows
Open Library's live list with no adult filter in the code, and adult titles had to be hidden by hand for the PR #45 screenshots.
Apple's table puts infrequent mature or suggestive themes, and infrequent horror, at 9+. If you want to be stricter, answering
"Infrequent" to sexual content makes it 13+. 4+ would need a content filter first.

| Question | Answer | What was checked in the app |
|---|---|---|
| Parental controls, Age assurance | No | Neither exists |
| Unrestricted web access | No | No browser or address bar. Set links (privacy, support, Open Library, Goodreads) open in Safari view |
| User-generated content | No | Notes, quotes and ratings are private; nothing can be posted or shared to other users |
| Social media, Messaging and chat | No | None |
| Shared location | No | No location use |
| Advertising | No | No ad SDK in `package.json` |
| **Mature or suggestive themes** | **Infrequent** | Discover and search show Open Library titles, covers and descriptions with no adult filter |
| **Horror or fear themes** | **Infrequent** | Same reason: horror titles and covers can appear |
| Profanity or crude humor | None | None of the app's own |
| Alcohol, tobacco or drug use | None | None of the app's own |
| Sexual content or nudity, graphic sexual content | None | None of the app's own. See the note on 13+ below |
| All violence and weapons questions | None | None of the app's own |
| Medical or treatment information | None | None |
| Health or wellness topics | No | Reading habits only |
| Dating and relationships | None | None |
| Gambling, simulated gambling, loot boxes | None | None |
| Contests | None | Goals and badges are private; nobody competes |
| Made for Kids / Override | Not Applicable | |

## Screenshots

The Paper set (iPhone from PR #45, iPad and Duo from PR #47), in Jonah's order. Files: `package/screenshots/paper/`.

| Order | File | Caption (already in the image) | Line under it |
|---|---|---|---|
| 1 | `01-timer.png` | Know your real reading speed | Time every ten pages and see each split. |
| 2 | `02-finish.png` | Read more books every year | A spine for every book of your goal. Fill the shelf. |
| 3 | `03-discover.png` | Find your next great book | Popular this week, your series, authors you love. |
| 4 | `04-tonight.png` | Build a nightly reading streak | Your book, your pages and your streak, one tap from reading. |
| 5 | `05-months.png` | Get quicker every month | Pages a minute, month after month. |
| 6 | `06-sessions.png` | Every night against your best | Each session on one chart, with your records. |
| 7 | `07-faster.png` | Watch yourself read faster | Your first sessions in a book against your latest. |

iPad 13-inch set (required): the same seven frames in `package/screenshots/paper/ipad-13/`, 2064 x 2752, from PR #47. Apple scales
it down for smaller iPads. The iPhone Duo sets beside it are optional until April 2027.

## Price and availability

- **Price:** Free. No in-app purchases, so no paid apps agreement or banking is needed.
- **Countries:** all, except consider leaving out **China mainland**, which can ask for an ICP filing.
- **EU trader status:** yours to declare. A free app with no income is usually a non-trader, but that is not legal advice.
- **Mac and Apple Vision Pro:** turn both off. Neither has been tested.
- **Release:** manual, so approval does not publish it by surprise.

## Other fields

| Field | Value |
|---|---|
| Bundle ID | `com.jonahrothman.nightturn` |
| SKU | `nightturn` |
| Version | `1.0.0` |
| Content rights | Yes, it shows third-party content (book details and publishers' covers). You confirm you may use it |
| License agreement | Leave Apple's standard one |
| Export compliance | Answered in the build (`usesNonExemptEncryption: false`) |
| Accessibility labels | Leave unclaimed until VoiceOver and large text are tested on a device |
