# NightTurn App Store package (Dec 24, 2026 refresh)

**Draft, for Jonah to pick from and tweak.** Nothing here has been uploaded to App Store Connect or
anywhere else. This replaces the Dec 10 package on PR #22 (which stays open, untouched): the app has
changed a lot since Dec 9, so every image is recaptured from today's `release/1.0.0`, with a fresh
demo library of popular books.

Open `index.html` to see everything on one page.

![Lamplight, the lead set](screenshots/lamplight/overview.png)

## What's here

| Path | What it is | Status |
|---|---|---|
| `screenshots/lamplight/` | **Lead set.** Dark, upright phone, the proof lit and the rest dimmed | Near final: right sizes and format; words and order are yours |
| `screenshots/paper/` | Cream paper, dark ink, same phones and spotlight | Same |
| `screenshots/callout/` | The proof lifted out of the screen, larger, over a dimmed phone | Same |
| `screenshots/overlay/` | No device: the real screen edge to edge under the words | Same |
| `screenshots/<set>/iphone-6.3/` | 1206 x 2622, the size Apple requires (Dynamic Island, medium display) | |
| `screenshots/<set>/iphone-6.9/` | 1320 x 2868 (large display), optional | |
| `screenshots/<set>/overview.png`, `screenshots/compare-first-three.png` | Review strips, not for upload | |
| `header/header.png` | Product page header, 3840 x 1646 (21:9) | Draft |
| `header/search.png` | Search results asset, 3840 x 2560 (3:2) | Draft |
| `header/universal.png` | One asset for both, 5244 x 2950 (16:9) | Draft, alternative to the pair |
| `preview/` | Storyboard and a mockup video. See `preview/README.md` | **Mockup only, not submittable** |
| `LISTING-DRAFT.md` | Name, subtitle, promo text, description, keywords, within limits | Draft; `../LISTING.md` is kept |
| `RESEARCH.md` | Apple's current specs and rules, what tends to convert, sources, dated | Reference |
| `seed/` | The demo library the screens show (`library.json`), and Open Library keys for its books | Source |
| `raw/` | The captured app screens and spotlight boxes the images are built from | Source |

## The frames (every set, same order)

| # | Headline | Screen (real, from `release/1.0.0`) |
|---|---|---|
| 1 | Know your real reading speed | The timer mid lap, with Discover's shelves behind it |
| 2 | Watch yourself read faster | Progress, Speed: "Your last five sessions are ...% faster than your first five" |
| 3 | Get quicker every month | Progress, Speed: the months chart |
| 4 | Every night against your best | Progress, Speed: every session on one chart, and your raised bars |
| 5 | Read more books every year | Progress, Books: the 2026 shelf and the goal forecast |
| 6 | Build a nightly reading streak | Tonight: the book, the streak, Start reading |
| 7 | Find your next great book | Discover (a real tab since Dec 8; see the PR) |

Frames 1 to 3 share one glow, because search results show those three side by side.

## The demo library

30 real, popular books (Suzanne Collins, James Clear, Rebecca Yarros, Kristin Hannah, Percival
Everett, Emily Henry, Tara Westover, Rick Rubin and more, fiction and nonfiction), and a year of reading
by a made-up reader: 322 timed sessions, getting quicker month by month, a 52-night streak, 17 of 18
books finished toward a 2026 goal. Titles, authors and page counts are the books' own; covers are the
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
  then `npm run appstore:package -- --compose` (about a minute; `--set lamplight` for one set).
- **Books or reading:** edit the lists at the top of `scripts/appstore-seed.mjs`, run
  `node scripts/appstore-seed.mjs`, then `npm run appstore:package` (captures again, about 10 min).
- **Listing:** edit `LISTING-DRAFT.md`, then `node scripts/appstore-listing-check.mjs`.

Every PNG is checked for its exact Apple size and RGB with no alpha as it is written.
