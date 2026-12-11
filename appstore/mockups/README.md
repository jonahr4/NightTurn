# App Store mockups: three directions

Made by `npm run appstore:mockups` (`scripts/appstore-mockups.mjs`), following
`../SCREENSHOTS-AND-MARKETING.md`: lead with the reading timer, reading speed and getting
better over time; show the graphs; a slight 3D device; the app's own look. The app name is one
variable, `APP_NAME`, at the top of the script.

| Direction | Idea |
|---|---|
| [`tilt/`](tilt/index.html) | The phone turned a few degrees in 3D under a soft orange glow, headline above. The calmest, closest to the app itself. |
| [`callout/`](callout/index.html) | A large phone running off the bottom, with the line that matters lifted out of the screen, bigger, floating over it. Leads hardest with the numbers. |
| [`paper/`](paper/index.html) | Cream paper and dark ink type with the dark phone standing on it like a book on a table. Stands apart from dark store pages; the first frame carries the icon and name. |

Order, same in every direction: 1 the timer mid-lap, 2 "you read 21% faster than when you
started", 3 December faster than October, 4 latest session against your average, 5 time
left in the book, 6 Tonight.

Each direction has `iphone-6.3/` (1206 x 2622, the size Apple requires) and `iphone-6.9/`
(1320 x 2868), opaque RGB PNGs, plus `index.html` to look at the set side by side.

**The data is real.** Every number on these images is what the app drew from the seed
library, which is Jonah's own reading since October. Nothing is drawn as data that the app
did not draw. Publishing these shares that reading history; that is Jonah's call before
anything is uploaded. The one change made while capturing, in a throwaway browser: a new
finish date (Dec 13) for Red Rising, because the seed's own date has passed, and two and a
bit timed laps for the timer frame, as `scripts/appstore-screenshots.mjs` already does.

`raw/` holds the captured screens and `raw/callouts.json` where each callout's text sat on
screen. `npm run appstore:mockups -- --compose` re-composes from them without recapturing.
