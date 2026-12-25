# Entering NightTurn in App Store Connect

For Jonah, in order. Copy the text inside each box exactly. It is checked against `LISTING.md` and `REVIEW-NOTES.md` by
`node scripts/appstore-listing-check.mjs`. Written 2026-12-24 from Apple's help pages, not from inside your account, so a label
may differ slightly. Where I could not confirm a location, it says so.

## Before you submit: five things only you can settle

| # | What | Why it blocks | What to do |
|---|---|---|---|
| 1 | **Look at the iPad screenshots next to a real iPad** | The required 13-inch set exists (PR #47): seven Paper frames, 2064 x 2752. They come from the browser preview, so the system's tab bar, which iPadOS puts near the top, is not in them | Merge PR #47. Install the TestFlight build on an iPad and compare one frame. If it looks different enough to mislead, retake it. Once iPad ships it can't be dropped |
| 2 | **`support@jonahrothman.com` can't receive mail** | The domain has no MX record (checked 2026-12-24), so mail to it should bounce. Apple requires the Support URL to lead to working contact information. The address is on the support and privacy pages and in the crash screen | Set up a mailbox or a forwarding service, add its MX records in Vercel DNS, then send a test message from another account |
| 3 | **The live privacy policy is out of date** | The live page (dated December 20, checked again 2026-12-24) names only Open Library. The version on `release/1.0.0` (dated December 22) adds Google Books and Apple's book search, which the app now uses. PR #46 also corrects how books are deleted and dates it December 24 | Merge PR #46, then `release/1.0.0` into `main`. Then check that `/privacy` says "Effective December 24, 2026" |
| 4 | **iCloud sync not yet proven on a device** | The description promises it. It needs the CloudKit schema deployed to Production | `docs/sync.md`, "Check it on the phone", steps 1 to 7. If you ship before it works, delete the iCloud sentence from the description and the review notes, and the end of the What's New text |
| 5 | Your contact details for App Review | Required, and seen only by Apple | Type them straight into App Store Connect. Don't put them in the repo |

You can fill in every field below before these are done. Just don't press Submit.

## 1. App Information

[App Store Connect](https://appstoreconnect.apple.com), **Apps**, **NightTurn**. In the sidebar, under General, **App Information**.
The app record already exists (`CHECKLIST.md`: made 2026-12-20, SKU `nightturn`).

**Name** (24/30)

```
NightTurn: Reading Timer
```

**Subtitle** (28/30)

```
Book tracker, pace & streaks
```

Keeping the bare name instead? Then use all three of these: name `NightTurn`, subtitle `Reading timer & pace tracker`, and in step 5 keywords
`log,journal,speed,habit,goal,tbr,bookshelf,stats,diary,library,list,page,note,quote,faster,streak`.

**Category:** Primary **Books**, Secondary **Productivity**.

**Content Rights:** Yes, it contains third-party content, and confirm you have the rights. This is your declaration: the app shows
book details and publishers' covers from Open Library, Google Books and Apple.

**License Agreement:** leave Apple's standard one.

## 2. Age rating

On the same page, below Age Ratings, click **Set Up Age Ratings**. Expect **9+** at the end.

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

**Result: 9+.** This changes the earlier 4+ draft. The app has no accounts and no public user content, but Discover shows
Open Library's live list with no adult filter in the code, and adult titles had to be hidden by hand for the PR #45 screenshots.
Apple's table puts infrequent mature or suggestive themes, and infrequent horror, at 9+. If you want to be stricter, answering
"Infrequent" to sexual content makes it 13+. 4+ would need a content filter first.

## 3. App Privacy

Sidebar, **App Privacy**.

**Privacy Policy URL**

```
https://nightturn.jonahrothman.com/privacy
```

Leave Privacy Choices URL empty. Click **Get Started**, choose **"No, we do not collect data from this app"**, Save, then
**Publish**. The reasoning is in `PRIVACY.md`.

## 4. Pricing and Availability

Sidebar, **Pricing and Availability**.

- Price: **Free**.
- App Availability, **Set Up Availability**: all countries, or Specific Countries without **China mainland** if you want to avoid a possible ICP filing.
- iPhone and iPad apps on **Mac** and **Apple Vision Pro**: turn both off (untested). I expect these on this page, but did not confirm it.

EU trader status is separate: **Business** at the top of the page, Agreements tab, Compliance section, Digital Services Act.

## 5. The version page

Sidebar, **1.0.0 Prepare for Submission** (it may say 1.0; set Version to `1.0.0`).

**Screenshots, iPhone.** Drag in the seven files in this order. Upload `package/screenshots/paper/iphone-6.3/` to "iPhone with
Dynamic Island (medium display)" and `package/screenshots/paper/iphone-6.9/` to "(large display)".

| Order | File | Caption (already in the image) | Line under it |
|---|---|---|---|
| 1 | `01-timer.png` | Know your real reading speed | Time every ten pages and see each split. |
| 2 | `02-finish.png` | Read more books every year | A spine for every book of your goal. Fill the shelf. |
| 3 | `03-discover.png` | Find your next great book | Popular this week, your series, authors you love. |
| 4 | `04-tonight.png` | Build a nightly reading streak | Your book, your pages and your streak, one tap from reading. |
| 5 | `05-months.png` | Get quicker every month | Pages a minute, month after month. |
| 6 | `06-sessions.png` | Every night against your best | Each session on one chart, with your records. |
| 7 | `07-faster.png` | Watch yourself read faster | Your first sessions in a book against your latest. |

**Screenshots, iPad 13-inch (required).** Same seven files, same order, from `package/screenshots/paper/ipad-13/` (2064 x 2752,
from PR #47). Leave the 12.9-inch and 11-inch slots empty: Apple scales the 13-inch set down for them
([screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications), read 2026-12-24).

**Screenshots, iPhone Duo (optional until April 2027).** Same order: `package/screenshots/paper/iphone-duo-inner/` to the inner
display slot and `iphone-duo-outer/` to the outer one.

**App Preview:** leave empty. The video in `package/preview/` is a mockup, and Apple only accepts real screen recordings.

**Promotional Text** (148/170)

```
Time your reading, watch yourself get faster and finish more books every year. Streaks, goals and badges from your own sessions. No account, no ads.
```

If you launch around New Year, this one also fits (149/170):

```
Set your 2027 reading goal and fill a shelf with a spine for every book you finish. Time each session, see your real pace and keep your streak going.
```

**Description** (2443/4000)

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

**Keywords** (99/100 bytes, no spaces)

```
log,journal,speed,habit,goal,tbr,bookshelf,stats,diary,library,list,page,note,quote,faster,calendar
```

**Support URL**

```
https://nightturn.jonahrothman.com/support
```

**Marketing URL**

```
https://nightturn.jonahrothman.com
```

**Version:** `1.0.0`

**Copyright** (Apple adds the symbol)

```
2026 Jonah Rothman
```

**What's New:** not shown for a first version. For TestFlight or a launch post (295/4000):

```
The first version of NightTurn.

- A reading timer with laps of 5, 10 or 20 pages
- Your real pace, and how it changes month by month
- Streaks, badges, and goals for books a year or pages a night
- Discover, for finding your next book
- Goodreads import, and iCloud sync between iPhone and iPad
```

**Build:** click add and pick the build you uploaded (`CHECKLIST.md`, step 5).

## 6. App Review Information

Lower on the same page.

- **Sign-in required:** off. There are no accounts, so no demo account.
- **Contact:** first name `TODO (yours)`, last name `TODO (yours)`, email `TODO (one you read)`, phone `TODO (yours, starting with + and the country code)`.
- **Notes** (2109/4000 bytes):

```
NightTurn is a private reading timer and book log for iPhone and iPad. There is no sign-in, account, purchase or advertising, so no demo account is needed. A new install starts empty.

Core loop, about two minutes, works offline:

1. On first launch a short welcome appears. Tap "Skip, take me in".
2. Open the Books tab and tap "Add a book".
3. Choose "By hand". Title: Test Book. Total pages: 30. Tap "Add book". The book's page opens.
4. Tap "Start reading", then "Start the clock".
5. Wait at least 5 seconds, then tap the large orange "Lap" button. It records pages 0 to 10. A tap within 3 seconds of the last one is ignored on purpose, to forgive accidental double taps.
6. Tap "Stop and log". Under "Stopped on", enter 30 and tap "Log session".
7. That was the last page, so "You finished it" appears. Tap "Done".
8. The Progress tab shows the finished book under Books, and the History tab lists the session. History may say "One session looks off": the app is noticing that 30 pages in a few seconds is unusually fast. That is expected in this test.

To try the online parts: open Discover, or search in "Add a book" by title, author or ISBN. Results come from public book catalogues (Open Library, Google Books and Apple's iTunes Search). No login is needed.

Other things to know:
- Camera: used only if you tap "Scan the barcode" to read a book's ISBN. Nothing is recorded or kept.
- iCloud: if the device is signed in, the library syncs through the user's own private CloudKit database. The app works fully without it. Status is in Settings, Your data.
- Discover shows titles, descriptions and covers from Open Library, a public catalogue. The user can press and hold a book to hide it. Users cannot post or share anything in the app.
- Goodreads: the user can import a CSV file they exported themselves, and can open a book's Goodreads page in Safari view. The app does not use a Goodreads API or login.
- No background modes. The timer is worked out from saved timestamps, so it stays correct after the phone is locked.
- Privacy policy and support links are in Settings (the gear at the top).
```

**Version Release:** Manually release this version.

## 7. Header and search art (optional)

Sidebar, **Asset Library**, add button, **Upload Creative Assets**: `package/header/header.png` and `package/header/search.png`.
You approved these in PR #45. They show on iOS 27 and later. The listing works without them, so they can wait.

## 8. Submit

Only when the five items at the top are done: **Add for Review**, then **Submit for Review**. After approval, press Release.
