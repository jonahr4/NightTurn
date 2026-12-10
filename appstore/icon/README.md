# App icon

**Shipped: `crescent-final`** (locked Dec 10, see the end of this file).

Drawn by `scripts/make-icons.py` (Pillow only). Change `CHOSEN` there and run it again to
switch the shipped icon; it rewrites `assets/icon.png`, `assets/splash-icon.png` and
`assets/favicon.png`.

| Variant | Idea |
|---|---|
| `moon-over-book` (shipped until Dec 10) | An open book with an orange crescent above it. The most literal: reading, at night. Holds up at home-screen size. |
| `moonrise` | Book and light: a full orange moon, or a lamp, rising behind the open pages. Warmer, but the half disc can read as a sunrise. |
| `night-cover` | A book face on with a crescent cut into the cover and an orange ribbon bookmark. Distinctive, but can read as a journal or notes app. |

All three stay in the app's palette: warm dark ink `#151310`, cream `#F6F0E2`, one orange
accent `#E9912D`. `sheet.png` shows them at large and home-screen sizes with the iOS mask.
The `.svg` files are the same geometry, for any later vector work (Icon Composer, the website).

## Round 2 (Dec 9, after feedback on #21)

`gallery-round2.png` shows these next to `moonrise` for reference. Any of them can be shipped by
setting `CHOSEN` to its name.

| Set | Variant | Idea |
|---|---|---|
| A: variant 2's book, with a moon | `tall-crescent` | The direct swap: the taller book, an orange crescent above it. |
| | `crescent-rising` | A large crescent rising behind the pages, where the sun was. |
| | `full-moon` | A whole moon clear of the book, with shallow craters (the accent a step darker) so it can't read as a sun. |
| | `crescent-star` | Crescent plus the asterisk as a star. |
| B: M with asterisk | `m-star` | The old mark rebalanced: larger, centred as a pair. |
| | `m-star-notch` | The asterisk in the M's notch. |
| | `m-moon` | The M with a small crescent in place of the asterisk. |
| C: N and NT | `n-star` | An N drawn in the M's serif hand, with the asterisk. |
| | `n-moon` | The N with a small crescent. |
| | `nt-star` | N and T sharing a top line, with the asterisk. |

## Round 3 (Dec 10, after feedback on #21)

Variant 2's book with A2's crescent rising behind the pages, in a series of moon sizes. Every
moon is bigger and fuller than A2's and keeps a real bite, so none of them turns back into
variant 2's half disc. `gallery-round3.png` shows them beside `moonrise` and `crescent-rising`.

| Variant | Moon |
|---|---|
| `crescent-d1` | A touch bigger and fuller than A2. |
| `crescent-d2` | Bigger again, a little thicker. |
| `crescent-d3` | Half the disc showing, a clear deep bite. |
| `crescent-d4` | Fuller: more moon than bite. |
| `crescent-d5` | Near the limit: at 60 px the bite starts to read as a notch. |
| `crescent-d6` | Past the limit at 60 px: reads as a lump, not a crescent. Kept to show where the line is. |

## Round 4 (Dec 10, after feedback on #21)

D4 exactly as it is, with only the crescent turned clockwise about the centre of its own disc, so
the moon stays in the same place behind the book and only the bite moves round. `gallery-round4.png`
shows them beside D4 at 0°.

| Variant | Turn | At 60 px |
|---|---|---|
| `crescent-e10` | 10° clockwise | Clear crescent. |
| `crescent-e20` | 20° | Clear crescent; leans up and to the right. |
| `crescent-e30` | 30° | Still a crescent, but the lower horn starts to tuck behind the right page. |
| `crescent-e45` | 45° | Borderline: the lower horn is hidden, it reads more as a dome with a scoop. |
| `crescent-e60` | 60° | Past the line: a half disc with a notch. Kept to show where it stops working. |

## Final (Dec 10, locked on #21)

`crescent-final` is the shipped icon: D5's moon size, turned 10° clockwise about the centre of its
own disc (the same turn as E10), on variant 2's book, same palette. `CHOSEN` is set to it, so
`assets/icon.png`, `assets/splash-icon.png` and `assets/favicon.png` are drawn from it.
`gallery-final.png` shows it beside D5 (its size) and E10 (its turn).
