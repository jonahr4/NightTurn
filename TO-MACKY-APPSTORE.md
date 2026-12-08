# App Store bundle is ready

Everything is local. Nothing was uploaded, submitted or deployed, and no account was logged into.

## Screenshots

`appstore/screenshots/`, six per size, PNG with no alpha:
`iphone-6.3/` (1206 x 2622) and `iphone-6.9/` (1320 x 2868).

| # | Headline | Screen |
|---|---|---|
| 1 | Pick up where you left off | Tonight |
| 2 | Time your reading, ten pages a lap | Timer, partway through lap 3 |
| 3 | Know how long is left | Red Rising, your time in this book |
| 4 | See your pace, then and now | Progress, Speed |
| 5 | Chase your best reading year | Progress, Books: the 50 spines |
| 6 | Line up what is next | Books, Want to Read |

Apple's page now **requires** the 6.3" class (Dynamic Island, medium); 6.9" is the largest, so you
have both. No iPad set, since the app is iPhone only.

## Packet

| File in `appstore/` | What it holds |
|---|---|
| `LISTING.md` | every listing field with limits and counts, categories, age rating, price |
| `PRIVACY.md` | "Data Not Collected" with reasoning, and the privacy manifest notes |
| `REVIEW-NOTES.md` | paste-ready notes for App Review with the walkthrough |
| `CHECKLIST.md` | your steps in order, with costs, times and where each field goes |
| `screenshots/`, `raw/` | the finished set and the unframed captures |

## Tool

`scripts/appstore-screenshots.mjs`: a small script driving headless Chrome over the existing app
preview, so there is nothing new to install (fastlane is not on this Mac, and its snapshot step
needs Xcode).

    npm run appstore:screenshots                  # capture and compose
    npm run appstore:screenshots -- --compose     # compose only, e.g. over iPhone screenshots

Needs Node (`/opt/homebrew/bin`), Google Chrome and macOS.

## What the screenshots are, exactly

- **Browser renders of the app's real code, not iPhone captures.** On a phone, icons are SF Symbols
  rather than the web equivalents, controls and headers are native, and the tab bar sits at the
  bottom. The browser's top tab bar is hidden and no iPhone one is drawn in. The status bar and
  phone outline are drawn by the script. Apple expects screenshots to match the app, so re-take them
  from your phone before submitting (CHECKLIST step 6).
- Your seed library, with the clock set to the evening of Dec 5.
- The two timer laps (11:04 and 10:50) are timed by the script, not reading you did.
- The finish date on Tonight is set to Dec 13 inside the capture browser, because your Oct 25 target
  has passed and the first screenshot led with that. Your data and `seed/` are unchanged.

## Needs your decision

1. **The default benchmark is yours.** A stranger's fresh install says "50 spines, one for each book
   you read in 2020". I confirmed this on a build without your library. It is untrue for them and a
   reviewer may notice. I recommend new installs start with no benchmark and offer to set one, while
   yours keeps 2020 and 50 (it needs to be saved as a setting; check your library file carries it,
   because it currently relies on the default). Not changed: this phase was packaging only.
2. **Book covers and your reading in public.** The screenshots show publishers' cover art (Red
   Rising, Golden Son, Small Fry) and your real titles, pace and dates. Apple can object to
   third-party artwork, and its guidelines prefer made-up data to a real person's. I used your seed
   library as asked. Keep it, or ask for a set with cloth covers or other books.
3. **Name.** "Marginalia" may be taken; I did not check. Fallbacks are in `LISTING.md`.
4. **Category.** Books first, Productivity second.
5. **Age rating.** 4+ as drafted, or 9+ if you want to allow for unfiltered Open Library results.
6. **Domain and support email** are still placeholders. Submission is blocked until they work.
7. **EU trader status and countries.** Yours to declare; I suggest leaving out China mainland.

## One thing I noticed in the timer

"Seconds a page" during a lap divides the time so far by the whole lap's pages, so it starts near
zero, shows green and climbs (52.9 in screenshot 2, against a usual 67.9). Worth changing to the
pace of finished laps before launch. I left the code alone.

As in the first phase, I stayed inside this folder, so there is no session log in
`agent-context/sessions/`.
