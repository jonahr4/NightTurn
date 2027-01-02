# Design

The single style authority for NightTurn (formerly Marginalia). Every screen follows this. Change it here first.

## App Read

APP READ: private reading stopwatch and record for one reader, used one-handed in bed at
night, calm bookish language with the feel of a native iOS app, leaning StyleSheet tokens
+ native chrome.
platforms: iOS first-class, Android best-effort, web = marketing/privacy/support only
posture: iOS-first, branded content on native chrome
offline: the app is local-first; only Discover and book lookup need a network

## Dials

- DESIGN_EXPRESSION 6: own palette and serif display type; tab bar, headers, sheets stay native.
- MOTION_INTENSITY 4: press feedback, countdown, lap verdict, spine lighting, recap reveal. Nothing loops except the paused/running dot.
- VISUAL_DENSITY 4: generous on Tonight and Timer, tighter in History and shelves.

## The one idea: notes in a margin

The mark is a capital M with an asterisk. The asterisk is the only ornament in the app:
it marks a record, a milestone, or a note. Nothing else is decorated. The signature
element is the 50-spine "Reading like 2020" shelf. The signature screen is the timer.

## Color (dark first, one theme at a time)

Warm ink and cream from the icon. One accent. Green and red mean faster and slower only,
and are always paired with a word or sign.

| token | Night (default) | Ember (low blue) | Paper (light) |
|---|---|---|---|
| bg | #151310 | #000000 | #F4EFE4 |
| surface | #1E1B17 | #0F0A06 | #FCF9F2 |
| raised | #2A2621 | #1B120A | #EAE3D3 |
| line | #38322B | #2E1E12 | #D8CEBA |
| ink | #F6F0E2 | #E3B98D | #221D16 |
| dim | #ADA392 | #A07E5D | #655C4D |
| accent | #E9912D | #D07A24 | #8F4F00 |
| onAccent | #1C1004 | #140800 | #FFF8EC |
| good | #7CCF95 | #A6B95C | #17693A |
| bad | #FF8670 | #E5654F | #AD3020 |
| bar | #2A2621 | #1B120A | #CFC1A5 |

`bar` is a chart column that is not picked out in the accent. On Paper `raised` is too close to the
page for that, so it has its own, darker colour; on Night and Ember it is `raised`.

Settings, Appearance also has System: Paper while the device is in Light Mode, Night while it is in
Dark Mode, changing with it. Night stays the default. `theme/index.ts` turns System into one of the two
before any screen sees it, so screens only ever ask for colours and never look at the device themselves.

Heat ramp (calendar, spines): accent at 0.28 / 0.5 / 0.75 / 1.0 over raised.

## Type

- Display and numbers: the system serif (New York on iOS, `ui-serif`). Medium weight.
  Tabular lining figures for anything that changes.
- Everything else: system sans (SF Pro). No custom fonts to load, no flash.

| role | size/line | face |
|---|---|---|
| timer | 88/96 | serif, tabular, scaled down to fit past one hour |
| display | 44/50 | serif |
| figure | 30/36 | serif, tabular |
| title | 22/28 | serif |
| heading | 18/24 | serif |
| body | 16/23 | sans |
| label | 14/19 | sans medium, `dim` |
| caption | 13/18 | sans, `dim` |

Sentence case everywhere. No tracked all-caps eyebrows. No em dashes in any string.
Dynamic Type: body, label, caption unbounded; display, figure, timer capped at 1.3;
buttons and segmented controls capped at 1.4.

## Space, shape, surface

- 4pt grid: 4, 8, 12, 16, 24, 32, 48. Screen side padding 20.
- Radius by role: controls, panels, menus and primary actions 20 (the round corner of Discover's search field), cover 4, spine 2.
- Cards are rare. Sections are separated by space and a hairline. A filled surface means
  "this is one tappable object" (current book, live timer bar).
- No shadows except the book cover (one elevation token). No gradients, except the short fade under the pinned top bar into the page colour. No blur.

## Components

- Primary button: accent fill, 56pt, one per screen, bottom half (thumb).
- Secondary: raised fill, 48pt. Text button: accent text, 44pt.
- Every touchable: 44pt minimum, scale 0.97 spring on press, accessibility role + label.
- Beside a catalogue book: one 56pt plus that opens Reading, Want to Read, Read. What applies is checked; the book's own shelf opens the book.
- Segmented control: native UISegmentedControl.
- Icons: SF Symbols through `expo-symbols` only.
- Lists: FlashList. Rows are cover or day number, two lines, trailing value.
- Swipe actions: the Books list only. Left for Edit and Delete; Delete always asks first, and a full swipe never deletes.
- Forms: label above field, error text below, submit stays above the keyboard.
- Sheets: native formSheet with grabber; pull down closes. Each has a Close button.
- A session opens to read, centred, with one pencil opposite Close and no other sign of editing. While editing, Cancel replaces Close, a pull down does nothing, and one Save keeps laps, pages and notes together. With laps, pages and time are the laps added up.
- Confirmations: system alert, destructive actions only. Success is a state change plus a haptic.

## Charts

Every chart's heading says what it shows, in a sentence. Values are written on columns and
bars, so those have no axes to decode. Months before tracking began are marked untracked, not
zero. With too little data the panel says what is needed instead of drawing.

Line graphs have axes, in 10pt figures on faint lines, with the axis name running up the side.

- Speed, on a book's page and on Progress: `pages/min` in round steps taken from the data. Through one
  book, a line at every 10% and a figure at every 20%; a session sits where it began.
- A book's Progress: `Percent complete`. Starts at 0% the day before the first session, one dot per day
  read, joined by straight lines. A tick for every day, taller for a day read. No dates on the axis.
  While a book is being read, a dotted line runs to its expected finish, the same date as Finish line.
- What a tap picks is told under the graph beside the accent rule. The cover goes with it only where
  the page does not already say which book it is.

## Clock faces

Settings, Appearance picks how the timer draws the running lap. All three show the same time.

- Original (default): 88pt figures, the margin line, a 4pt bar toward the time to beat.
- Dial: clock hands, no figures. The rim is Tonight's 6pt progress bar bent into a ring; it fills with
  the seconds, level with the second hand. An hour hand appears once a lap passes an hour.
- Hybrid: the same clock, with the lap time in figures in the middle.

When a lap starts over the hands wind back to the top in 850ms, the second hand by an extra turn, and
the lap result waits for them. Reduce Motion skips the winding. The margin line sits under every face,
and is what says ahead or behind. The clock is sized from the height left over, 220pt at most.

The 15 second buttons sit left and right of the clock, at its middle height. Past an hour Original's
figures need the whole row, so there they move up to the corners; on Dial and Hybrid they stay put.

## Countdown

Start the clock counts 3, 2, 1 over the Start sheet before the timer starts. A ring fills a third on each
count, clockwise from the top, and each count lasts a second. A tap anywhere starts at once; Cancel, opposite
where Close was, goes back to the form as it was left. Leaving the app mid count starts the clock, so locking the
phone never loses the reading. Resuming a paused timer does not count down. The rules are in `lib/countdown.ts`.

## Year calendar

Habit's year grid scrolls within one year and stops at its ends. Pulled past January, the year before
appears in the gap with a ring round it; past December, the year after. The ring is full at 64pt of gap,
and letting go then goes to that year, opening at the end it was pulled from. Let go sooner and it springs
back. Past the first year read, or this year, there is no badge and the grid just springs back. VoiceOver
has the same turns as actions on the year under the grid. The rules are in `lib/yearPull.ts`.

## Haptics

Lap: medium impact. Record lap: success notification. Start, pause, stop: light impact.
Countdown: light impact on 3 and 2, medium on 1, then the start's own light impact.
Pickers and stars: selection. Destructive confirm: warning. Never on navigation.
The year pull: medium impact once, as the ring fills. Nothing while pulling or on the turn itself.

## Motion

Springs for press; on the countdown a 700ms ring sweep and a 320ms change of number; 220ms fade and 8pt rise for the lap verdict and recap lines; spines
light in sequence once when the Books view first appears. All collapse to instant under
Reduce Motion.

## Voice

Plain, quiet, specific. State what is known and how it was worked out. Never invent a
number. Empty states say what will appear and how to make it appear.

## Asking for a review

Apple's own prompt only, never our own question first. It can follow Done on Logged or You
finished it, after a book is finished or a session clearly beats the usual pace. Three asks
at most, 120 days apart, none a year after the first. Settings has "Don't ask me again". The rules are in
`lib/review.ts`; nothing else may call `askForReview`.

## Navigation (Nav Read)

NAV READ
platforms: iOS (Android best-effort)
tabs (5): Tonight, Books, Discover, Progress, History
```
app/
  _layout                      root Stack (providers, database gate)
  (tabs)/_layout               NativeTabs
    (tonight)/index            Tonight        -> push book/[id], settings
    books/                     Shelves        -> push book/[id]
    discover/                  Discover       -> sheet found/, push series
    progress/                  Habit | Speed | Books segments
    history/                   Sessions | Notes segments
  book/[id]                    push; its header and About are shared with found (components/BookInfo)
  series                       push: a series' books in order, from the series line on a book
  by                           push: an author's or a subject's books, from a book
  settings                     push (gear on Tonight)
  timer                        full-screen modal, Hide returns; a bar on Tonight reopens it
  start                        sheet: book, start page, lap size
  start-book                   part-height sheet over start: which book, by its cover
  stop                         sheet: where did you stop
  recap/[id]                   sheet: what this session changed
  finished/[id]                sheet: rate it, next book
  add                          sheet: search or by hand
  found/                       sheet with its own stack; everything opened from the book pushes inside it, so back finds the book
    [work]                     catalogue book, the same header and About as book, then editions, add
    by, series, book/[id], badges   the same screens as outside; components/places picks which copy a link opens
  edit-book/[id]               modal: details form
  edition/[id]                 modal: edition and cover
  session/[id]                 sheet: figures, badges, laps, notes to read; the pencil turns it into the edit form
  log                          sheet: log pages by hand
  note                         sheet: new or edit note/quote
  goals                        sheet from Progress (rounded page sheet, X)
  settings-goals, benchmark    push from Settings, Reading (back arrow), same content as the sheet
  year/[year]                  push: year in review
  privacy, support             web pages (native opens the hosted URL)
```
entry points: settings from the gear on Tonight and on Progress
android back: default pop; edit-book keeps unsaved changes only on Save
max taps to any core screen: 2

Five tabs is the ceiling and is justified: they are the reference app's five places, and
each is returned to on its own. There is no center button; the timer starts from Tonight.
