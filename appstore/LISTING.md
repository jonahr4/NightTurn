# App Store listing

Language: English (U.S.). Paste the text inside each box. `CHECKLIST.md` says where each field lives
in App Store Connect. Limits checked against Apple's App Store Connect Help on 2026-12-08.

**Not live yet:** the three web addresses are `nightturn.jonahrothman.com` (`lib/site.ts`), served
from `site/` on Vercel. Check they load before submitting; App Review opens these links.

## App name

Limit 30 characters. Draft: **9**.

```
NightTurn
```

Availability of the name has not been checked. If App Store Connect says it is taken, pick one:

- `NightTurn: Reading Timer` (24)
- `NightTurn Reading Log` (21)
- `NightTurn: Lap Reader` (21)

The name under the icon on the phone stays NightTurn either way. (Renamed from Marginalia on
2026-12-09: night time plus turning pages. The bundle ID, iCloud container and SKU were renamed to match on 2026-12-11, before anything was registered with Apple.)

## Subtitle

Limit 30 characters. Draft: **26**.

```
Reading timer and book log
```

## Promotional text

Limit 170 characters. Draft: **129**.

```
Time your reading in laps, see your real pace and know when you will finish. No account needed. Your library stays on your phone.
```

This one can be changed at any time without a new version.

## Description

Limit 4000 characters. Draft: **1981**.

```
NightTurn is a stopwatch for your reading. Start it when you open the book, tap Lap every ten pages, and stop when you put it down. It keeps your pace, your streak and your place, and tells you how long the rest of the book will take you.

It is built for reading in bed with one thumb: a dark screen, a very large Lap button that says which page to tap it at, and nothing else to fuss with.

WHILE YOU READ
- Lap splits of 5, 10 or 20 pages, measured against your usual pace
- A quiet word when you read your fastest 10 pages yet
- Pause, undo a lap, or restart one if you dozed off
- Jot a note or save a quote without leaving the timer
- If the app closes mid session, your timer is still there when you return

WHEN YOU STOP
- Pages, time and pace for the sitting
- Your streak and your place in the book
- A finish date worked out from how you actually read, with the reasoning shown

OVER TIME
- A calendar of the nights you read
- Your pace then and now, and your records
- A shelf of spines that fills as you finish books, measured against a past year of your choosing
- Goals for books a year or pages a night
- A year in review

YOUR BOOKS
- Shelves for Reading, Want to Read and Read, grouped by author or series
- Search by title, author or ISBN, pick your edition and cover, or add a book by hand
- Suggestions drawn from what is already on your shelves
- Import your Goodreads library from its CSV file

HONEST NUMBERS
NightTurn does not make up statistics. When there is too little to go on, it says what it needs instead of guessing.

YOURS ALONE
There is no account, no server, no analytics and no advertising. Your library is stored on your iPhone and works without a connection. If you use iCloud, it also syncs through your own private iCloud, which nobody else can read. Searching for books, suggestions and new covers use Open Library, Google Books and Apple Books. Export everything whenever you like: a full backup, spreadsheets of your sessions and books, and your notes as a text file.
```

## Keywords

Limit 100 bytes. Draft: **94**.

```
tracker,pace,streak,pages,books,shelf,journal,notes,quotes,stopwatch,goals,habit,tbr,speed,lap
```

No spaces. Leaves out words already in the name and subtitle, and other companies' names.

## Support URL

No stated limit; must include https. Draft: 43 characters.

```
https://nightturn.jonahrothman.com/support
```

## Marketing URL (optional)

No stated limit; must include https. Draft: 35 characters.

```
https://nightturn.jonahrothman.com
```

The product page shows "Coming soon to the App Store". Fine for review; after launch swap it for
Apple's badge linking to the app (a comment in `site/index.html` marks the spot).

## Privacy policy URL

No stated limit; must include https. Draft: 43 characters.

```
https://nightturn.jonahrothman.com/privacy
```

## Copyright

No stated limit. Draft: **18**.

```
2026 Jonah Rothman
```

## Categories

| Field | Choice | Why |
|---|---|---|
| Primary | **Books** | Everything in the app is about the books you read, and it is where readers look for a tracker. |
| Secondary | **Productivity** | The heart of it is a timer with goals and records. |

Apple describes Books as apps for "content that is traditionally offered in printed form". This is a
tracker rather than a reader, so if review objects, swap the two.

## Age rating

Expected result: **4+**. App Store Connect's wording may differ slightly from these labels.

| Question | Answer | Basis in the app |
|---|---|---|
| Parental controls | No | none built in |
| Age assurance | No | none |
| Unrestricted web access | No | no browser or address bar; Settings opens the privacy, support and Open Library sites |
| User-generated content (shared with others) | No | notes and ratings stay on the phone |
| Social media | No | none |
| Social media disabled for under 13 | No / not applicable | no social features |
| Messaging and chat | No | none |
| Shared location | No | no location use |
| Advertising | No | none |
| Profanity or crude humor | None | none of its own |
| Horror or fear themes | None | none of its own |
| Alcohol, tobacco or drug use or references | None | none |
| Dating and relationships | None | none |
| Medical or treatment information | None | none |
| Health or wellness topics | None | reading habits only |
| Mature or suggestive themes | None (see note) | none of its own |
| Sexual content or nudity | None (see note) | none of its own |
| Graphic sexual content and nudity | None | none |
| Cartoon or fantasy violence | None | none of its own |
| Realistic violence | None | none |
| Prolonged graphic or sadistic violence | None | none |
| Guns or other weapons | None | none |
| Gambling | No | none |
| Simulated gambling | None | none |
| Contests | None | the past-year shelf is a private target |
| Loot boxes | No | none |
| Made for Kids | No (Not applicable) | made for adult readers |
| Override to a higher rating | No | |

**Note, your call:** search and genre browsing (including Romance and Horror) show titles,
descriptions and covers from Open Library, which nobody here curates or filters. "None" rates the
app's own content. If you would rather be cautious, answer "Infrequent" for Mature or suggestive
themes, which makes it 9+.

## Price and availability

- **Price:** Free. No in-app purchases or subscriptions, so no paid apps agreement or banking is needed.
- **Countries:** all, except consider leaving out **China mainland**, which asks for an ICP filing.
- **EU:** App Store Connect asks you to declare whether you are a "trader" under the Digital Services
  Act. A free personal app with no revenue is usually a non-trader, but that is your declaration to
  make. Traders have contact details shown publicly.
- **Mac and Apple Vision Pro:** iPhone apps are offered there by default. Untick both; neither is tested.
- **Release:** choose "Manually release this version" so approval does not publish it by surprise.

## Other fields

| Field | Value |
|---|---|
| Bundle ID | `com.jonahrothman.nightturn` |
| SKU | `nightturn` |
| Version | `1.0.0` (build number is managed by EAS) |
| What's New | not asked for a first version |
| Content rights | "Yes", it shows third-party content (Open Library, Google Books and Apple Books details and publishers' cover art). You must confirm you have the right to; Apple can object to publishers' cover art in screenshots, so consider screenshots with plain cloth covers. |
| Export compliance | already answered in the build (`usesNonExemptEncryption: false`) |
| Advertising identifier | not used |
| Accessibility labels | leave unclaimed until you have tested VoiceOver and large text on a phone |
