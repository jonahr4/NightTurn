# Keyword research (Dec 24, 2026)

**Short version:** lead with "reading timer". It describes the app exactly, the App Store suggests it as people type, and the apps
ranking for it are small. "Book tracker" and "reading tracker" belong in the listing, but a new app won't beat Goodreads for them.

## How this was done, and its limits

- **Who ranks:** Apple's public iTunes Search API, US store, 26 phrases, 2026-12-24. Its order may differ from what a phone shows.
- **What people type:** the App Store's autocomplete, US, same day. It is an undocumented Apple endpoint. Being suggested is a sign people search a phrase, not a count.
- **How rivals describe themselves:** their live App Store pages, same day.
- **Not verified: search volume.** I have no numbers and give none. Real popularity scores need an Apple Ads account.
- "Realistic" is my judgement, from how many ratings the top apps have.

## Phrase by phrase

Numbers in brackets are US ratings.

| Phrase | Covered by | Why it is here | Top five on 2026-12-24 | Realistic for a new app? |
|---|---|---|---|---|
| reading timer | name | Exact match for what the app is. Autocomplete offers it | ToRead (10), ReadingClock (150), Reading Timer (27), Readkin (0), Bookly (65,312) | **Best shot.** Four of the top five have 150 ratings or fewer |
| reading pace | name + subtitle | The differentiator | 리딩페이스 (0), Tally (0), Pace (0), PagePace (1), ReadPace (1) | **Realistic, but probably few searches**: autocomplete offers only one app's name |
| reading streak | name + subtitle | Shown in frame 4. Autocomplete offers it | Reading Streak (1), Bookmory (16,277), Margin (0), StoryGraph (3,664), Reading Habit Tracker (0) | **Realistic.** Mostly new apps, plus Bookmory and StoryGraph |
| reading habit | name + `habit` | What people want from a tracker | Readaily (2), Kobo Books & Audiobooks (28,037), Bookly (65,312), Read On (0), Readence (0) | **Realistic** below the leaders |
| reading goals | name + `goal` | Yearly and nightly goals. Likely seasonal (January), which I could not measure | Pace (0), Bookly (65,312), StoryGraph (3,664), Goodreads (795,205), Reading List (30,495) | Hard at the top, possible lower down |
| reading journal | name + `journal` | Notes and quotes per book. Autocomplete offers it | Reading Journey (456), Reading Journal (35), TBR (4,455), Reading Journal (7), Book Tracker (0) | **Realistic.** Many small apps rank |
| reading speed | name + `speed` | Frame 1's headline | Reading Trainer (225), Outread (1,410), Impossible Speed Reading Game (139), Speed reading (146), QuickReader (616) | Mixed: these are mostly speed-reading trainers, so some searchers want something else |
| reading log | name + `log` | Common phrase for this kind of app | Goodreads (795,205), Bookly (65,312), Fable (85,554), Reading List (30,495), StoryGraph (3,664) | Hard: the leaders hold it |
| reading stats | name + `stats` | Autocomplete offers it | StoryGraph (3,664), Goodreads (795,205), Reading List (30,495), Bookmory (16,277), BookBook (0) | Hard at the top, small apps from fifth place |
| tbr | `tbr` | Readers' shorthand for the Want to Read shelf | TBR (4,455), Goodreads (795,205), Mibrary (280), Bookly (65,312), Fable (85,554) | Mixed: small apps do rank |
| bookshelf | `bookshelf` | Autocomplete offers it. The app draws a shelf | Bookshelf (80,875), Bookology (1,229), Bookshelf-Your virtual library (3,159), Bookshelf (4,290), Bookly (65,312) | Hard |
| book tracker | subtitle | The main phrase for the whole category | Bookly (65,312), Goodreads (795,205), Fable (85,554), Bookology (1,229), Book Tracker (6,405) | **Not realistic at launch.** Here for relevance and longer phrases |
| reading tracker | name + subtitle | Same | Bookly (65,312), Goodreads (795,205), Fable (85,554), StoryGraph (3,664), Margins (21,753) | **Not realistic at launch** |
| book library | subtitle + `library` | People cataloguing their own books | Libby, the library app (4,690,514), BookBuddy (15,839), Bookshelf-Your virtual library (3,159), Bookshelf (4,290), Book Nook (37) | Hard: Libby and Apple Books |
| book quotes | subtitle + `quote` | The app saves quotes | Bookclub (12), Daily Book Quotes (9), Book Quotes by rovingy (182), hanjul-note (0), Quotify (138) | **Realistic.** Small apps, though some are quote-of-the-day |

The other single words fill out longer phrases: `list` (reading list, book list), `diary` and `calendar` (both suggested after
"reading"), `page` and `note` (page tracker, reading notes), `faster` ("read faster" is suggested). These are the weakest picks,
so cut from here first.

## How rivals position themselves

| App | Subtitle | US ratings | Leads with |
|---|---|---|---|
| Goodreads: Book Tracker & More | Reviews, lists & reading goals | 795,205 | Community and reviews |
| Fable: Track & Discuss Books | A modern app for every reader | 85,554 | Book clubs |
| Bookly: Book Tracker | Booktok Reading Log | 65,312 | Real-time tracking, timer, stats |
| Reading List: TBR Book Tracker | Bookshelf Log, Journal & Goals | 30,495 | Organising a list |
| Margins: Book Tracker | Build a stronger reading habit | 21,753 | Design and habit |
| Bookmory - reading tracker | Book log, notes, timer & stats | 16,277 | Habit, timer, journal |
| Book Tracker: Bookshelf & TBR | Reading log, journal & stats | 6,405 | Organising a library |
| StoryGraph: Reading Tracker | Book recommendations and stats | 3,664 | Stats and recommendations |
| Basmo.Reading Tracker,Book Log | AI book notes & reading goals | 1,502 | Remembering what you read, AI |
| Reading Timer - Time & Pages | Reading Log, Journal & Habits | 27 | Timer |
| ToRead: Reading Timer | Calm reading tracker & log | 10 | Timer without pressure |
| Tally: Reading Pace Tracker | Log sessions and track pace | 0 | Pace |

What this says:

- Nearly every one puts a search phrase in its **name**. That is why the recommended name is "NightTurn: Reading Timer" and not the bare name.
- Timers are common, and several apps mention pace. **None of the 21 descriptions checked mentions laps.** Lap splits and getting faster over time are what set NightTurn apart, so the description and screenshots lead with them. It is not a search term: nobody types "lap" to find a reading app, as far as autocomplete shows.

## Changes from draft 3 (PR #45)

| Change | Why |
|---|---|
| Name gains "Reading Timer" | It was draft 3's fallback. The rankings above make it the better first choice |
| Subtitle becomes "Book tracker, pace & streaks" | With "reading timer" in the name, the subtitle can cover "book", "tracker" and "streak" |
| `stopwatch` cut | "Reading stopwatch" has no suggestions, and its results are plain stopwatch apps |
| `lap` cut | No sign anyone searches it for reading |
| `book` cut from the bare-name set | Apple says not to repeat your category, and the category is Books |
| `finish` cut | No evidence for it |
| `shelf` became `bookshelf`; plurals became singular | "Bookshelf" is the suggested word, and Apple treats plurals as duplicates |
| `stats`, `diary`, `list`, `calendar`, `faster` added | Each appears in a suggested reading phrase |

## Don't use

| Term | Why |
|---|---|
| goodreads, storygraph, bookly, bookmory, fable, libby, kindle, audible | Other companies' names. Apple: "Names of other apps or companies aren't allowed" |
| booktok | Built on TikTok's name. Bookly uses it in its subtitle, but it is a risk with little gain |
| speed reading, rsvp, trainer | NightTurn times reading; it does not teach speed reading |
| words per minute, wpm | Not in this release (still in open PR #27) |
| audiobook, ebook, reader | It doesn't play or open books |
| social, club, friends, widget, ai | Not in the app |
| kids | Reserved for the Kids category |
| free, best, #1, app | Prices, claims that can't be verified, or words Apple calls too generic |
| reading challenge | A real, suggested phrase, but the app has goals, not challenges. Worth revisiting if that changes |

The description does say "Import your Goodreads library from its CSV file". That is a plain statement of a feature, and
StoryGraph, Margins and Fable mention Goodreads too. It stays out of the name, subtitle and keywords.

## Apple Ads

Not needed for launch. If you try it later, start with exact match on "reading timer" and a small daily cap. An account also shows
Apple's own popularity scores, the best check on this page. Apple Ads suggests bidding on popular brand names; that is allowed in
ads, but never in the listing's keywords.

## Sources (all read 2026-12-24)

- [Apple, App Store search](https://developer.apple.com/app-store/search/): keyword rules, and the trade-off between common and rare terms
- [Apple, platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information): field limits, "100 bytes", no other apps' names
- [Apple, App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) 1.5, 2.3.7, 2.3.8
- [Apple, age rating values](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)
- [Apple, choosing a category](https://developer.apple.com/app-store/categories/)
- [Apple Ads, keyword best practices](https://ads.apple.com/app-store/best-practices/keywords)
- [iTunes Search API](https://itunes.apple.com/search?term=reading+timer&entity=software&country=us&limit=25) (one example query)
- App Store pages: [Goodreads](https://apps.apple.com/us/app/id355833469), [StoryGraph](https://apps.apple.com/us/app/id1570489264), [Bookly](https://apps.apple.com/us/app/id1085047737), [Bookmory](https://apps.apple.com/us/app/id1515533482), [Reading List](https://apps.apple.com/us/app/id1217139955), [Margins](https://apps.apple.com/us/app/id6737528718), [Fable](https://apps.apple.com/us/app/id1488170618), [Book Tracker](https://apps.apple.com/us/app/id1491660771), [Basmo](https://apps.apple.com/us/app/id1542456934), [Reading Timer](https://apps.apple.com/us/app/id6751752917), [ToRead](https://apps.apple.com/us/app/id6757129946), [Tally](https://apps.apple.com/us/app/id6762467373)
- [AppTweak, the iOS keyword field](https://www.apptweak.com/en/aso-blog/how-to-optimize-your-ios-keyword-field) (a vendor, seen only as a search summary: agrees with Apple on plurals and repeats)
