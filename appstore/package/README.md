# NightTurn App Store package (Dec 24, 2026 refresh)

**Draft. Paper is the set to ship (Jonah, Dec 24); the other three are kept for comparison.** Nothing here has been uploaded to App Store Connect or
anywhere else. This replaces the Dec 10 package on PR #22 (which stays open, untouched): the app has
changed a lot since Dec 9, so every image is recaptured from today's `release/1.0.0`, with a fresh
demo library of popular books.

Open `index.html` to see everything on one page.

![Paper, the set to ship](screenshots/paper/overview.png)

## What's here

| Path | What it is | Status |
|---|---|---|
| `screenshots/paper/` | **The shipping set.** Cream paper, dark ink, dark phone | Near final: right sizes and format |
| `screenshots/lamplight/` | Dark, upright phone, one warm glow across frames 1 to 3 | Alternative |
| `screenshots/callout/` | The proof lifted out of the screen, larger, over a dimmed phone | Alternative |
| `screenshots/overlay/` | No device: the real screen edge to edge under the words | Alternative |
| `screenshots/<set>/iphone-6.3/` | 1206 x 2622, the size Apple requires (Dynamic Island, medium display) | |
| `screenshots/<set>/iphone-6.9/` | 1320 x 2868 (large display), optional | |
| `screenshots/<set>/ipad-13/` | 2064 x 2752 (iPad 13" display), required because the app runs on iPad | |
| `screenshots/<set>/iphone-duo-inner/` | 2007 x 2853 (iPhone Duo, inner display) | Optional until April 2027 |
| `screenshots/<set>/iphone-duo-outer/` | 1398 x 2034 (iPhone Duo, outer display) | Optional until April 2027; shows the Duo open |
| `screenshots/<set>/overview-<size>.png`, `screenshots/compare-first-three-<size>.png` | Review strips for the iPad and Duo sets, not for upload | |
| `screenshots/<set>/overview.png`, `screenshots/compare-first-three.png` | Review strips, not for upload | |
| `header/header.png` | Product page header, 3840 x 1646 (21:9) | Draft |
| `header/search.png` | Search results asset, 3840 x 2560 (3:2) | Draft |
| `header/universal.png` | One asset for both, 5244 x 2950 (16:9) | Draft, alternative to the pair |
| `preview/` | Storyboard and a mockup video. See `preview/README.md` | **Mockup only, not submittable** |
| `LISTING-DRAFT.md` | Name, subtitle, promo text, description, keywords, within limits | Draft; `../LISTING.md` is kept |
| `RESEARCH.md` | Apple's current specs and rules, what tends to convert, sources, dated | Reference |
| `seed/` | The demo library the screens show (`library.json`), and Open Library keys for its books | Source |
| `raw/` | The captured app screens (and the boxes callout and overlay use) the images are built from | Source |
| `raw/banner/` | The banners' own captures, frozen so the approved banners never change with the screenshots | Source |

## The frames (every set, same order)

| # | Headline | Screen (real, from `release/1.0.0`) |
|---|---|---|
| 1 | Know your real reading speed | The timer mid lap, in front of Discover. No logo |
| 2 | Read more books every year | Progress, Books: the 2026 shelf (32 of 34, two full rows) and the goal forecast |
| 3 | Find your next great book | Discover (a real tab since Dec 8) |
| 4 | Build a nightly reading streak | Tonight: the book, the streak, Start reading |
| 5 | Get quicker every month | Progress, Speed: the months chart |
| 6 | Every night against your best | Progress, Speed: every timed session on one chart, and your raised bars |
| 7 | Watch yourself read faster | Progress, Speed: "Your last four sessions are ...% faster than your first four" |

Order, no logo and no highlights are Jonah's, from his PR #45 comment of Dec 24. The screens are shown as
the app draws them: nothing is outlined, lit or dimmed (the callout set still lifts one part out, without an
outline, because that is what the set is).

In Lamplight, frames 1 to 3 share one glow, because search results show those three side by side.

## iPad and iPhone Duo

Sizes are from Apple's [screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications),
read Dec 24, 2026. The words, the order and the demo library are the iPhone sets'. What differs, and why:

- **Headline on one line, device larger.** These canvases are much wider for their height, so the iPhone layout
  left little room for the screen (`screenshots/layout-before-after-ipad-13.png`).
- **The app sits in its 640 pt column on iPad**, with empty page beside it. That is how the app draws. Callout and
  overlay enlarge the column, so nothing there is empty.
- **Tonight:** the backup reminder ("only on this phone") is dismissed with the app's own Not now.
- **The Duo's outer slot shows the Duo open.** Closed, iOS moves the status bar and tab bar to the side of the
  screen, which the web preview can't draw.
- **Not in any capture:** the system tab bar (iPadOS may place it at the top). The status bar and device frame are
  drawn, and Apple publishes no status bar height for the Duo, so that one is an estimate. Compare with a simulator.

## The demo library

45 real, popular books (Suzanne Collins, James Clear, Rebecca Yarros, Kristin Hannah, Percival
Everett, Emily Henry, Tara Westover, Rick Rubin and more, fiction and nonfiction), and a year of reading
by a made-up reader: 296 sessions, 29 of them timed, getting quicker month by month, a 58-night streak, 32 of 34
books finished toward a 2026 goal and the last two in hand. The app draws 17 spines a row, so a goal of 34
is two full rows; only timed sessions go on the speed charts, so timing about two evenings a month (and
logging the rest by hand, as the app allows) keeps the sessions chart readable. Titles, authors and page counts are the books' own; covers are the
ones the app itself picks (Apple Books artwork first). The sessions are invented, deterministically,
by `scripts/appstore-seed.mjs`; every number on the screenshots is what the app works out from them.

It replaces `seed/library.json` only while the app is being built for capture, and the real seed is
put back straight after (also after a failed or killed run). It never ships in the app.

Discover's "Popular right now" is Open Library's live weekly list, cached in `raw/net/` (not
committed) on the first capture. A few titles are hidden with the app's own Hide button (the list is
in `scripts/appstore-seed.mjs`): covers that are photos of used copies with shop or library stickers,
adult titles (screenshots must be 4+), and titles shown in another language. Check the shelf after a
fresh capture; the week's list changes.

## How to change something

- **Words or order:** edit `SHOTS`, `BANNER` or `SCENES` at the top of `scripts/appstore-package.mjs`,
  then `npm run appstore:package -- --compose` (a few minutes; `--set paper` for one set).
- **Books or reading:** edit the lists at the top of `scripts/appstore-seed.mjs`, run
  `node scripts/appstore-seed.mjs`, then `npm run appstore:package` (captures again, about 20 min).
- **Listing:** edit `LISTING-DRAFT.md`, then `node scripts/appstore-listing-check.mjs`.

- **One size only:** add `--size ipad-13` (or several, comma separated; names in `SIZES`). Other sizes, the banners
  and the preview mockup are left alone.

Every PNG is checked for its exact Apple size and RGB with no alpha as it is written.
`npm run appstore:check-images` checks every screenshot on disk again, and that no frame is missing.
