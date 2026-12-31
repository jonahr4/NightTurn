# Learning how people use NightTurn, without breaking the privacy promise

Ideas for Jonah to choose from, written 2026-12-26. On 2026-12-29 Jonah chose Apple's own analytics (option 1), and what that needed is
built: see the checklist next. No policy, listing, Settings or App Store answer has changed. Apple pages were read on those days; repo
claims were checked against the files named.

## Checklist: Apple's own analytics

NightTurn has been on the App Store since 2026-12-26, so the checks below can start now. The app has no analytics code and needs none.

### Done in this repo

| Piece | What it gets you | What it does not |
|---|---|---|
| `eas.json`, production: `RCT_SYMBOLICATE_PREBUILT_FRAMEWORKS=1` | React Native now comes as a ready-made framework without its crash symbols. This has React Native's own install script add them, so its lines in Apple's crash reports show function names instead of bare addresses. Tested by archiving the app both ways on 2026-12-29: `React` had no matching symbols without it, and does with it | No more crash reports than before, only readable ones. JavaScript lines still aren't named. Starts with the next build |
| `site/index.html`: `referrerpolicy="origin"` on the two App Store links | The site tells browsers never to say where a tap came from (`site/vercel.json`). These two links now pass the site's address, and only that, so Apple can list the site under Web Referrer | *Not certain:* Apple doesn't say how it recognises the website, so this removes a likely obstacle rather than fixing a proven fault. Starts when the site is deployed |
| `tests/apple-analytics.test.ts` | Fails if either setting is lost, if an analytics or crash-upload package is added, or if the privacy manifest starts declaring collected data | |

### Checked, nothing to change

- Nothing in the app, its config or its plugins turns crash reports or diagnostics off, and none of the
  Apple pages listed at the end asks an app to add a setting to be counted.
- App Store builds make symbols for the app's own code. EAS (build tools 28.5.0) doesn't turn off uploading them, and Xcode includes them by default.
- The privacy manifest in the archived app still says no tracking and no collected data.

### What Apple reports with no code

| Where | What | Who is counted |
|---|---|---|
| App Store Connect, Analytics | Impressions, product page views, downloads, sources, territories | Everyone. From five first-time downloads |
| Same | Installations, deletions, sessions, active devices, retention, crash counts | Only people who share with developers. From five active devices in the dates chosen |
| Xcode, Organizer, Crashes | Crash reports | People who share, and every TestFlight tester |
| Xcode, Organizer, Metrics | Launch time, memory, battery, hangs, disk writes | People who share, once there are enough |

"People who share" have **Share With App Developers** on, in iOS Settings, Privacy & Security, Analytics & Improvements. The app can't
read or change it.

**Crashes Apple never sees:** when a screen fails to draw, `screens/Crash.tsx` catches it and the app keeps running. That is better for the
reader, but Apple counts no crash. You hear of those only if the reader taps "Tell support what happened". So zero crashes in the
dashboard does not mean zero errors.

### What you still have to check

- [ ] **Analytics:** find the opt-in rate first. Usage, retention and crashes describe only that share of people.
- [ ] **Analytics, Acquisition, Sources:** Web Referrer should list `nightturn.jonahrothman.com` some days after the site is deployed. Only taps in
  Safari count there on iPhone; Chrome shows as an app referrer. To test it, tap the link in Safari on an iPhone.
- [ ] **Analytics, Acquisition, Campaigns, +:** make one link per place you post. The button appears once the app has analytics data. A name can
  have 30 characters, and a campaign shows after a day and five downloads. App Store Connect builds the link, including your account's provider token.
- [ ] **Retention:** cells stay blank until enough people share. Expect gaps for the first weeks.
- [ ] **Next build:** read Apple's email after the upload. "Upload Symbols Failed" for `React` means the first setting did not work.
  Expect the same warning for nine others, which this setting doesn't cover: `hermesvm` (the JavaScript engine),
  `ReactNativeDependencies`, `ExpoImage`, `ExpoCameraBarcodeScanning`, `libavif`, and four starting `SDWebImage`. Crashes inside those
  still arrive, with bare addresses on their lines. The app's own code has its symbols.
- [ ] **Xcode, Window, Organizer:** signed in to your developer account, open Crashes and Metrics for NightTurn.
- [ ] **Keep each build's archive or `.ipa`.** Apple says to keep the archive of every build you distribute.
- [ ] **Optional, App Store Connect API:** Apple's downloadable reports include crashes, sessions, installs and the opt-in rate. An Admin has to
  request each one the first time.

### Left out on purpose

- **MetricKit.** It hands performance and crash reports to the app, on the reader's phone. They reach you only if the app sends them, which
  would break the promise. Organizer already shows you Apple's own totals.
- **Campaign tags on the site's links.** They need your provider token, and Web Referrer should already cover the site.
- **Letting drawing errors crash the app** so Apple counts them. Worse for the reader.
- **Symbols for those nine frameworks.** No setting does it, so it would take a custom build step to maintain. Worth it only if crash reports
  start pointing there.
- **Asking readers to turn sharing on.** It would raise the numbers, but it is new Settings copy beside "no analytics". Your decision.

## The short version

| Option | What you would learn | Data leaves the device for us? | "Data Not Collected" survives? |
|---|---|---|---|
| 1. Apple's own App Analytics | Downloads, active devices, retention, crashes | No. Apple collects it and shows you totals | Yes |
| 2. Insights shown only to the reader | Nothing about other people | No | Yes |
| 3. Opt-in anonymous counters | Which features get used, among people who opt in | **Yes** | **Plan on no** (details below) |
| 4. Tracking, content, uploading SDKs | Not considered | Yes | No |

**Recommendation:** options 1 and 2, which change no promise. Consider 3 only if a specific product question is still open
after launch. The decision is yours: see the end.

## What the app promises today

| Promise | Where |
|---|---|
| "No account, no server, no analytics." | `screens/Settings.tsx`, the About note (both versions, iCloud on and off) |
| "There is no account, no analytics and no advertising." | The description in `appstore/LISTING.md`, repeated in `appstore/CONNECT-GUIDE.md` |
| "NightTurn collects no data." and "the app contains no analytics, advertising, crash reporting or tracking software" | `site/privacy.html` |
| "No, we do not collect data from this app", so the page reads Data Not Collected | `appstore/PRIVACY.md`, `appstore/CONNECT-GUIDE.md` section 3 |
| `NSPrivacyTracking` false; no tracking domains; no collected data types | `app.json`, `ios.privacyManifests` |
| No analytics, advertising, crash or attribution SDKs | `package.json` |

The library is in SQLite on the device and, with iCloud on, in the reader's own private CloudKit database, which you cannot read
(`appstore/PRIVACY.md`). The app's own automatic requests are book lookups to Open Library, Google Books and Apple Books. Apart
from those and iCloud, things leave only when the reader acts: a Goodreads or support link, an export, or the crash screen's
"Tell support what happened", which opens an email they can read before sending (`screens/Crash.tsx`).

## Option 1: Apple's App Analytics

It is in App Store Connect, under the app's Analytics tab. Usage figures need at least five active devices.

**What it would tell us**

- How people find the app: impressions, product page views, conversion rate, downloads and redownloads, by source and territory.
- Whether they stay: installations, deletions, sessions, active devices, active in the last 30 days, and retention by day since install.
- Whether it is stable: crashes by app version and device, with crash logs in Xcode.
- Which post or link brought people in, using campaign links. No app change.

**What it cannot show**

- Anything inside the app. The metrics Apple documents cover no screens, buttons or features, so it can't say whether anyone uses Discover or laps.
- Everyone. Usage and retention include only people who agreed to share usage data with developers. Apple shows you that opt-in rate.
- Small numbers. Apple's metric definitions ask for at least five active devices before usage appears, and its reports drop rows with fewer
  than five users and add a little noise. Expect gaps in the first weeks.

**Privacy cost:** none added. Apple gathers this under the choice each person made in iOS Settings, whatever we do. You see totals, never a person.

**Changes needed:** no analytics code, policy or listing change. Two build and website settings, now done (see the checklist).

**"Data Not Collected" survives: yes.** Apple's privacy page says "You are not responsible for disclosing data collected by Apple."
It also says to declare data *you* collect from Apple's services. Reading Apple's totals in the dashboard does not look like that to me,
but that is my reading, not a ruling from Apple.

**Two more places that need no code**

- **TestFlight** shows sessions and crashes per tester and collects written feedback. It is not anonymous for people invited by email (name and
  address show); people who join by public link appear as anonymous. Good for asking a few readers directly.
- **CloudKit Console** has aggregate request charts and an active users figure for apps that use CloudKit. *Uncertain:* I could not confirm it
  covers an app like ours that uses only private databases. Look once sync is live.

## Option 2: Insights computed on the device, for the reader

A feature, not telemetry. Much of it exists: Progress already shows pace, time of day and reading habits (`screens/progress/`), and there are
badges and a year in review.

**What it would tell us:** nothing about other people. It tells *the reader* about themselves. You would see only your own.

The current tables could also answer, for one reader:

- How many sessions were timed and how many logged without a time (`sessions.seconds` is empty for those).
- How often they take a note or quote during a session (`notes.session_id`).
- Lap size, goals set and books finished.

They can't answer which screens were opened, whether Discover was used, or whether a book came from a barcode scan. Those aren't recorded,
and recording them would be new data, even if it stayed on the device.

**Privacy cost:** none, if it reads only what is already stored and sends nothing.

**Changes needed:** a small card in Progress or Settings if you want one. No policy change. A listing line only if you want to advertise it.

**"Data Not Collected" survives: yes.** Apple: "Data that is processed only on device is not 'collected'".

## Option 3: Opt-in, anonymous counters

The only option that shows which features people use. It is also the only one that breaks a promise: **once any usage data is sent, "no
analytics" and "collects no data" are false, even if it is opt-in and anonymous.**

**What it would tell us:** of the installs that opted in and reported, how many used each feature that month. Worth counting, as yes or no:

| Counter | The decision it informs | Already stored on the device? |
|---|---|---|
| Sent a report | The total the others are compared with | Not needed |
| Timed a session | Is the timer the heart of the app for others too? | Yes |
| Logged a session without a time | Should logging by hand be easier to reach? | Yes |
| Took a note during a session | Is the in-timer note worth its space? | Yes |
| Has a goal set | Do goals deserve more prominence? | Yes |
| Opened Discover | Is Discover worth the upkeep? | No, needs a new local flag |

**What it still could not tell us:** retention, journeys or unique people, because without an ID two reports can't be connected. A reader with an
iPhone and an iPad may count twice. People who opt in are not typical. With few users the numbers mean little.

**How it would have to work**

- Off by default. A plain question with two equal choices, a switch in Settings, and the exact report shown before it is sent.
- At most one report a month, holding only the yes or no answers above.
- No user, device or install ID. No titles, authors, ISBNs, notes, searches, page counts, exact times or free text. No app version, country or
  device model either: with few users, each one helps single someone out.
- The server adds to running totals and discards the report, so there is no table of individual reports.
- You look at totals only after enough reports have arrived (say 50, my suggestion), or watching them change would reveal single reports.

**Privacy cost:** real, though small.

- We would run a server that can receive data from readers' devices, for the first time.
- Every request carries an IP address. Not keeping it means turning off logs at the host as well as in our code. *Uncertain:* no host has been
  chosen, and whether one can guarantee this must be checked first.
- With no IDs, fake reports can't be reliably filtered out.
- "No analytics" is a simple claim people can trust. "Optional anonymous analytics" is honest, but weaker.

**Changes needed, all in the same release**

| What | Change |
|---|---|
| App code | The question, the switch, the local Discover flag, the report and one network call. Keep the opt-in choice per device: the `settings` table syncs through iCloud |
| Server | A small endpoint and a store of totals, with a host that keeps no IP logs. Someone must maintain it |
| Settings copy | Replace "No account, no server, no analytics", and the line saying lookups are the only thing sent, in `screens/Settings.tsx` |
| Privacy policy | Rewrite "collects no data", "never sent to us", "no NightTurn server", "contains no analytics" and the children section in `site/privacy.html`; the same claims in `web/Privacy.tsx`; a new effective date |
| App Store privacy answers | Declare Usage Data, **Product Interaction**, for **Analytics**, not linked to the user, not used for tracking. Redo `appstore/PRIVACY.md` |
| Privacy manifest | Add the same type to `NSPrivacyCollectedDataTypes` in `app.json`. Tracking stays false |
| Listing | Remove "no analytics" from the description in `appstore/LISTING.md` and `appstore/CONNECT-GUIDE.md` |
| Other copies of the promise | `site/index.html`, `web/Landing.tsx`, `README.md`, `docs/sync.md`, `appstore/package/LISTING-DRAFT.md` |

**"Data Not Collected" survives: plan on no.** The page would most likely read "Data Not Linked to You: Usage Data".

There is one possible exception. Apple makes disclosure optional for "Product Improvement Programs" that are opt-in with two clear choices, can be
changed at any time, aren't linked to the user, and are used only to improve the app. This design is meant to fit. But the same page says "data collected
on an ongoing basis after an initial request for permission must be disclosed", and how the two fit together is *uncertain*. I would declare it
either way: a page saying "Data Not Collected" for an app that sends usage data invites the wrong kind of attention. The Settings, policy and
listing changes are needed regardless.

**Two alternatives I looked at**

- **CloudKit's public database** instead of a server. Each record stores the ID of the user who created it, so it fails the no-identifiers rule.
- **A "share my usage" button** that opens an email with a readable summary. No server, and the reader sees every word, but the email shows who sent
  it, so it is not anonymous. The policy and privacy answers would still need a fresh look.

## Option 4: Off the table

- **Per-user or per-device tracking:** it builds a history of one person, exactly what the app promises not to have.
- **Anything tied to library content:** what someone reads, and what they write about it, is the most private thing in the app.
- **Crash SDKs that upload:** they send device details to another company, and Apple already gives you crash logs from people who agreed.
- **Any third party that receives identifiers:** we can't control what it keeps or combines, and the reader never chose it.

None of these could keep "Data Not Collected". All would need the policy, Settings and listing rewritten, and any that count as tracking would need Apple's permission prompt.

## Recommendation

1. **Default, no change to any promise:** use Apple's App Analytics from launch day, with a campaign link for each place you post. Treat on-device
   insights as an ordinary feature, to build only if readers would enjoy them.
2. **For "how do people use it" questions early on:** ask TestFlight testers. With few users, five conversations will say more than counters.
3. **If you later want more, the smallest opt-in step:** option 3 with three counters (sent a report, timed a session, opened Discover), once a
   month, off by default. Do it only with a question whose answer would change what you build.

## The decision for you

**Is "no analytics, no data collected" a permanent promise, or one you would trade for opt-in feature counts?**

- **Permanent:** options 1 and 2 are the whole plan, and nothing needs changing.
- **Tradeable:** say which product question is worth it. Option 3 then becomes its own PR, with the copy, policy and App Store answers changing
  together, before anything is sent.

## Sources

Apple pages, read 2026-12-26 and 2026-12-29:

- [App privacy details](https://developer.apple.com/app-store/app-privacy-details/): "collect", Product Improvement Programs, data types, data collected by Apple
- [App Analytics](https://developer.apple.com/app-store-connect/analytics/), [app usage](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage/), [app retention](https://developer.apple.com/help/app-store-connect-analytics/engagement/app-retention/)
- [Metric definitions](https://developer.apple.com/help/app-store-connect/reference/performance-metrics/) and [analytics reports](https://developer.apple.com/help/app-store-connect-analytics/overview/analytics-reports-api/): minimum counts and noise
- [Campaign links](https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links)
- TestFlight [tester information](https://developer.apple.com/help/app-store-connect/test-a-beta-version/view-tester-information)
- [CloudKit Console session, WWDC24](https://developer.apple.com/videos/play/wwdc2024/10122/) and [creatorUserRecordID](https://developer.apple.com/documentation/cloudkit/ckrecord/creatoruserrecordid)
- [Acquisition sources](https://developer.apple.com/help/app-store-connect-analytics/acquisition/acquisition): Web Referrer, Safari and other browsers
- [Crash reports](https://developer.apple.com/documentation/xcode/diagnosing-issues-using-crash-reports-and-device-logs), [debugging information](https://developer.apple.com/documentation/xcode/building-your-app-to-include-debugging-information) and [Organizer metrics](https://developer.apple.com/documentation/xcode/analyzing-the-performance-of-your-shipping-app)
- [MetricKit](https://developer.apple.com/documentation/metrickit)
