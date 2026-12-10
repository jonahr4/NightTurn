# NightTurn App Store draft package

**Draft, for Jonah to react to and tweak.** Nothing here has been uploaded to App Store Connect
or anywhere else. The three earlier directions in `../mockups/` (tilt, callout, paper) are
untouched; this is a fourth, refreshed set plus everything around it.

Open `index.html` to see it all on one page.

![The six screenshots](screenshots/overview.png)

## What's here

| Path | What it is | Status |
|---|---|---|
| `screenshots/iphone-6.3/` | Six screenshots, 1206 x 2622, the size Apple requires (Dynamic Island, medium display) | Near final-ready: right size and format; wording and order are yours to change |
| `screenshots/iphone-6.9/` | The same six at 1320 x 2868 (large display). Optional: Apple scales the 6.3 set if missing | Same |
| `screenshots/overview.png` | All six side by side, for review only | Not for upload |
| `header/header.png` | Product page header, 3840 x 1646 (21:9), key art inside Apple's safe area | Draft |
| `header/universal.png` | One asset for header and search, 5244 x 2950 (16:9) | Draft, alternative to the two others |
| `header/search.png` | Search results asset, 3840 x 2560 (3:2) | Draft |
| `preview/` | App preview storyboard and a mockup video. See `preview/README.md` | **Mockup only, not submittable** |
| `LISTING-DRAFT.md` | Name, subtitle, promo text, description, keywords, within limits | Draft; the old `../LISTING.md` is kept |
| `RESEARCH.md` | What Apple allows, what tends to convert, sources | Reference |
| `raw/` | The captured app screens and spotlight positions the images are built from | Source |

## The set: "Lamplight"

Dark ink background with a warm lamp glow, the app's own New York serif and one orange accent,
like reading in bed with a lamp on. Each frame: a small orange eyebrow naming the feature, a
big headline naming the benefit, one line of support, and the real screen on a large upright
phone (no tilt, so it reads at thumbnail size). The part of the screen that proves the headline
is lit; the rest is dimmed. The glow runs on across frames 1 to 3, because those three appear
side by side in search results.

| # | Eyebrow | Headline | Screen |
|---|---|---|---|
| 1 | (icon and name) | A stopwatch for your reading | Timer mid-lap |
| 2 | Your pace | See how much faster you are getting | "You read 21% faster than when you started" |
| 3 | Finish line | Know the night you will finish | Finish by Dec 13, on pace |
| 4 | Every session | Every night, measured against your best | Latest session vs your average |
| 5 | Goals | Chase your best reading year | The 2020 shelf of spines |
| 6 | Private by design | Your books stay on your phone | Tonight |

Order follows your marketing note (timer, then speed, then getting better over time) and
Apple's advice to put the strongest benefit first.

## The data

Every number is what the app drew from the seed library, your own reading since October, as in
the earlier mockups. In the throwaway capture browser two things are set, the same as the older
scripts do: a finish date of Dec 13 for Red Rising (the seed's own date has passed) and two
timed laps (11:02 and 10:49) so the timer frame has splits. Nothing else is drawn as data.

## Editing it

Everything is generated, so edits are one line and a rebuild:

- **Words:** `SHOTS` at the top of `scripts/appstore-package.mjs` (eyebrow, headline, line,
  and which part of the screen to light up). `APP_NAME` and `TAGLINE` are just above.
- **Rebuild without recapturing:** `npm run appstore:package -- --compose`. Takes a few minutes.
- **Recapture from the app too:** `npm run appstore:package`. Takes longer; needs Chrome.
- **Colours, layout, glow:** `frame()`, `lamp()` and `banner()` in the same script.
- **Listing copy:** edit `LISTING-DRAFT.md`, then `node scripts/appstore-listing-check.mjs`
  checks every field against Apple's limits.

The video's raw frames (`raw/video/`, about 18 MB) are not committed; `--compose` skips the
video when they are missing, and a full run makes them again.

## Open decisions for Jonah

1. **Which set to ship:** Lamplight (this), or one of tilt, callout, paper. Lamplight was built
   to read at thumbnail size; the others are moodier.
2. **Frame 1 headline:** "A stopwatch for your reading" (what it is) vs a benefit such as
   "Know your real reading speed".
3. **Frame 6:** privacy ("Your books stay on your phone") vs something else, e.g. the year in
   review or the Goodreads import. Note the privacy claim changes once iCloud sync ships.
4. **Subtitle:** `Reading timer & pace tracker` (recommended) vs the current
   `Reading timer and book log`. The keywords depend on this choice.
5. **Header:** whether to use one at all (they show on iOS 27 and later), and the header plus
   search pair vs the single universal asset.
6. **Preview video:** worth recording a real one? It needs a device build. The mockup shows the
   story it would tell.
7. **Repo weight:** this package adds about 24 MB of PNG and MP4 on top of the earlier mockups.
   Fine for now; once a set is chosen, the losing directions can be deleted.
8. **Icon in the older paper set:** `../mockups/paper` frame 1 uses the pre-#21 icon. This
   package uses the shipped one (D5 moon at 10 degrees). Left as is, since those concepts are
   not to be changed.
