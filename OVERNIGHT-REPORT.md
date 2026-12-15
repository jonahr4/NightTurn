# Overnight report: NightTurn, Dec 8-9, 2026 (overnight run plus the daytime continuation)

Two sessions of Claude Code on the Mac mini. The overnight run (01:40 to about 02:45 ET)
opened PRs #2 to #18 and stopped on the usage limit. The daytime continuation picked up
from there and opened #19 to #26. **Nothing is merged. Nothing was pushed to main**
(apart from the one sanctioned overnight step, the ADDENDUM-TESTING-CI.md commit).

## Review first

1. **#4: your Swift iCloud module was never committed.** An unanchored `ios/` in
   `.gitignore` hid `modules/marginalia-sync/ios/`. It's not on GitHub and not on the mini.
   Merge #4, then commit the Swift from the Mac that has it (commands in #4 and NEXT-STEPS.md).
2. **#20 NightTurn rename**, then **#21 icon** (pick one of three), then **#22 mockups**.
3. **#24 NEXT-STEPS.md**: everything only you can do, in order.

## Every PR

### Overnight run (#2 to #18)
| PR | What |
|---|---|
| #2 | Timer: seconds a page counts only pages actually read (replaces #1, which was on a stale main; closed) |
| #3 | Notes pause the timer while you write (9a) |
| #4 | gitignore anchors; the Swift module was never committed (**manual step for you**) |
| #5 | CI on Linux runners: Jest + typecheck on every push, nightly Maestro on an Android emulator, EAS build on version tags. **Updated today**, see CI below |
| #6 | Settings: iCloud sync status in plain words, and overlapping sessions to resolve |
| #7 | The box around every selector's rounded corners: root cause was the native segmented control's background (9e) |
| #8 | Start Reading from a book starts that book; page count editable (9b, 9c) |
| #9 | Speed: names the sessions compared, tappable records, more detail under each dot, book beside each best (9i, 9k, 9l) |
| #10 | Goals: a yearly goal with dynamic pacing; the 2020 benchmark optional and off by default, isolated in `lib/benchmark.ts` (9g, 9f) |
| #11 | Habit: Pages and Nights lenses, highlights, months that page back like soft pages (9h) |
| #12 | Spot mislogged sessions against your own usual, and check them in one sheet (9j) |
| #13 | History edit: session time on the native countdown wheel (9p) |
| #14 | Progress bar as the fore-edge of the book, like the web app (9d) |
| #15 | Within reach as progress cards, quotes that look like quotes, clearer Discover sections (9o) |
| #16 | Books: a covers view beside the spine shelf (9m) |
| #17 | Year in review recomposed: best month, most-read book, highlight tiles (9n) |
| #18 | Appearance: a Custom option (9f) |

### Daytime continuation (#19 to #26), in the brief's priority order
| PR | What |
|---|---|
| #19 | **ISBN scan** (9q): Scan the barcode on Add a book (expo-camera), ISBN parsing with check digits and plain-words hints, lookup through the existing Open Library client so the edition's page count comes with it. Finished from the uncommitted overnight work; tests expanded to happy path plus edge cases per function |
| #20 | **NightTurn rename**, user-facing everywhere: display name, wordmark, website, Settings, messages, export names, listing. Bundle ID, iCloud container, slug, scheme, SKU, db and module names unchanged on purpose |
| #21 | **New icon**: an open book under an orange crescent, plus two variants (Moonrise, Night cover) rendered in the PR. `scripts/make-icons.py` regenerates everything; switch with `CHOSEN` |
| #22 | **App Store mockups**, three directions (Tilt, Callout, Paper), timer, pace and getting faster first, both App Store sizes. Stacked on #20 |
| #5 (update) | **CI e2e fixed: 4 of 4 Maestro flows pass** on the Android emulator, see below |
| #23 | **Durability/performance**: a 40,000-session synthetic library (tests only). Pace per book 904 ms to 1.4 ms, milestones 407 ms to 6 ms, year in review 70 ms to 9 ms |
| #24 | **NEXT-STEPS.md** and **FEATURES-PROPOSED.md**, with the Goodreads research |
| #25 | **Backup reminder** (proposed feature #1): last backup under Export in Settings, a quiet card on Tonight after a month with unsaved sessions. Local only |
| #26 | This report |

All code PRs: tests and `tsc --noEmit` green on their branch. Visual PRs have before/after
screenshots from the web preview.

## CI (#5): the emulator did boot, and end to end is now green

The brief said the emulator never booted. That's true of the **first** run only (boot
timeout; the disk was full after the Android build, which the overnight run already fixed).
In the **second** run the emulator booted in 67 s and Maestro ran: `add-book` passed, three
flows failed on their own selectors, not the emulator:
- `timer-lap`, `finish-book`: `"Lap.*"` matched the "Lap 1, pages 286 to 296" heading, not
  the Lap button, so no lap was recorded. Then the "Log session" tap landed on the keyboard
  covering it and typed a 6.
- `import-backup`: the Android picker selected the file and waited for "Select".

Fixed today on `overnight/ci`, one cause per re-run (each run takes about 35 minutes):

| Run | Result | What it showed, and the fix |
|---|---|---|
| 48250549381 (overnight) | 1 of 4 | Lap tapped the heading; the Log session tap typed into the keyboard; the picker wanted Select. Fixed: tap Lap by its label, confirm Select |
| 48351373236 | 2 of 4 (import passes) | `hideKeyboard` sends Back on Android and closed the stop sheet; the chip reads "at the last lap" when the lap ends the book |
| 48358042892 | 2 of 4 | With the keyboard up, the first tap on a page chip only dismisses the keyboard. Fixed: type the page instead |
| 48363769933 | 1 of 4 | Page typed, but tapping the title left the keyboard over Log session; the picker opened on an empty Recent list (flaky) |
| 48370866083 | **4 of 4 pass** | Enter puts the number pad away; open Downloads when Recent is empty |

**End to end is green: all four flows pass** (timer lap, add a book, finish a book, import a
backup). The emulator boots in about a minute; the whole job takes about 35 minutes on a free
Linux runner. No services or money needed.

**App finding from this:** on the stop sheet, the page field takes focus and opens the
keyboard, and while it's open the first tap on a suggestion chip ("p. 296, finished this
lap") is swallowed to dismiss the keyboard. On iOS this is likely the same (React Native
ScrollView default). Fix would be `keyboardShouldPersistTaps="handled"` on the sheet's
scroll view. Not changed: it touches the stop sheet that several open PRs also edit.

## Blocked, and why

- **No Xcode on the mini.** Re-verified today: `xcode-select -p` is the Command Line Tools
  and there's no Xcode.app. So nothing native was built or run: the iCloud module, the
  barcode camera (#19), the new icon and splash on a device. `ADDENDUM-SYNC.md` says your
  other Mac has 26.2; Expo SDK 58 needs 26.4+. NEXT-STEPS step 3.
- **#4's manual commit** of the Swift module. Only you have the files.
- **Native features unverified on a device:** barcode scanning (#19), sync status (#6),
  the time wheel (#13) and segmented control fix (#7) were checked in the web preview only.

## The bundle-ID question

The bundle ID stays `com.jonahrothman.marginalia` and the container stays
`iCloud.com.jonahrothman.marginalia`, as you said. Customers never see either. **The
decision has a deadline:** the bundle ID can change only until the App ID (NEXT-STEPS
step 5) and the App Store Connect record exist; after that it's permanent. The iCloud
container can never be renamed or deleted once registered. Keeping both is harmless. Also
kept, and easy to change before `eas init` if you want: slug and scheme `marginalia`.

## Where reality differed from the briefs

- **v1:** "no sync exists", "tests are Vitest": wrong by the time it ran (v2 corrected both).
- **v1/v2:** Xcode 27.2 installed: there's no Xcode at all on the mini.
- **v2:** "build mockups on `pr-screenshots`": that branch is an orphan image host with no
  history in common with main, so code can't branch from it. The mockups use its role
  (hosting PR images) and build on main's screenshot pipeline instead (#22).
- **v3:** "the emulator never booted": it booted in the second run; the flows were wrong (above).
- **v1 workstream 6 (impeccable):** I ran only its CLI detector, with telemetry off and no
  skills or hooks installed in the repo. Results: **0 findings** on `screens/`,
  `components/`, `web/` and `app/`, and 3 on the mockup gallery pages, which are false
  positives (it assumed a white background; the real contrast is 7.9:1). The skill-based
  critique and P0/P1 fix pass weren't run in this session. Most of the polish it would have
  driven is already in your feedback PRs (#7, #14, #15, #17).
- **git:** a plain `git fetch` fails on this machine; pushes use
  `-c credential.helper='!gh auth git-credential'`.
- **Privacy policy:** it says data is "never transmitted". That stops being true when iCloud
  sync ships. A suggested sentence is in NEXT-STEPS step 10. Not changed in code, because
  it's your policy text.

## Not done

- Proposed features 2 to 5 (pace by time of night and book length, Lock Screen Live Activity,
  doze detection, year-over-year chart): written up in FEATURES-PROPOSED.md, not built.
- Incremental library reads: `readLibrary` re-reads everything after each write (33 ms at
  a realistic 4,000 sessions, 233 ms at 40,000). Fine for years; noted in #23.
- The impeccable skill critique (above).

## Decisions for you

1. Keep the bundle ID `com.jonahrothman.marginalia`? (before creating the App ID)
2. Icon: Moon over the book (shipped in #21), Moonrise, or Night cover? Wordmark: keep the
   asterisk, or use the crescent?
3. Mockups: Tilt, Callout or Paper (I'd pick Paper)? And **publishing your real reading
   data**: every number in them is your own history from the seed. Your call before upload.
4. The Settings tagline "For the pages you turn at night." (#20) is a placeholder of mine.
5. Is NightTurn free in the App Store and clear of trademarks? (not checked)
6. Website domain and support address (still the marginalia placeholders).
7. Goodreads: no supported sync exists and the export has no reading times (research in
   #24). Want a re-import that adds only what's new, or a Goodreads-format export?
8. Merge order: the PRs were all branched from the same main, so later ones may need small
   conflict fixes in Tonight, Settings and Progress. #22 is stacked on #20.
