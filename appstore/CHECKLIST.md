# Your steps to submission

In order. Times are rough estimates. The only required cost is Apple's 99 USD a year, unless you
buy hosting, a mailbox or extra EAS builds. Run commands from the project folder.

## 0. Decide (15 minutes)

Settle the name, category (Books, then Productivity), age rating (9+, because Open Library results
are unfiltered) and whether the screenshots keep real publishers' covers. Anything that changes
what the screenshots show belongs before step 5.

## 1. Try it on your phone (30 minutes, free)

    npx expo start --go

Walk through a full night: start a book, lap, add a note, stop, then check Progress and History.

## 2. Put the website and support address online (1 to 2 hours, usually free)

The site is plain HTML in `site/` (product page, privacy, terms, support), with no build step.

- Vercel: import the repo, set Root Directory to `site`, framework preset "Other", and leave Web
  Analytics and Speed Insights off (the policy promises no trackers).
- Add `nightturn.jonahrothman.com` as the project's domain and create the DNS record Vercel shows.
- Make `support@jonahrothman.com` receive mail, or change it. On 2026-12-24 the domain had no MX record, so it can't yet.
- A different address or email goes in `lib/site.ts` and the `site/` pages, then in `LISTING.md` and `PRIVACY.md`.
- Check `/`, `/privacy`, `/terms` and `/support` load on your phone. Read the policy and terms and agree with them.

## 3. Join the Apple Developer Program (99 USD a year; often a day or two)

[developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/)

- Needs: your Apple Account with two-factor authentication, legal name, a payment card, and
  sometimes photo ID. Enrolling as an individual shows your legal name as the seller.

## 4. Set up EAS (done 2026-12-21)

Project `@jonahro/nightturn`, linked in `app.json`. Builds run on this Mac (`--local`), so they
cost nothing and never wait in Expo's queue. Needs Xcode, fastlane and CocoaPods.

## 5. Build on this Mac and upload with Transporter (about 30 minutes)

Before each release: a clean tree on `main`, then `npm install`, `npx expo-doctor`,
`npm run typecheck` and `npm test`. Set `version` in `app.json` if it is a new version.

    eas build --platform ios --profile production --local

- Always `--local`. Never `eas submit`.
- The first run asks for your Apple sign-in and offers to make the distribution certificate and
  provisioning profile (with iCloud). Let EAS manage them; run that one yourself.
- `autoIncrement` raises `ios.buildNumber` in `app.json`. Commit the bump after the build.
- The `.ipa` lands in the project root (`build-<number>.ipa`, ignored by git).
- Upload: Transporter (Mac App Store), sign in, drag in the `.ipa`, Deliver. Apple processes it,
  usually within an hour. It goes to TestFlight, not to review.
- App Store Connect, NightTurn, TestFlight, Internal Testing: add yourself, then install from the
  TestFlight app. It should start empty. Run the walkthrough in `REVIEW-NOTES.md`.
- If a build fails, read the first real error, and rerun with `EAS_LOCAL_BUILD_SKIP_CLEANUP=1`
  in front to keep the working folder.

Production builds leave your library out (`EXPO_PUBLIC_INCLUDE_SEED=0` in `eas.json`).

## 6. iCloud for TestFlight and the App Store

These builds use CloudKit's Production environment. Sync stays off there until the schema is
deployed from Development in the CloudKit Console (see `docs/sync.md`, "Check it on the phone",
step 6). Without it, Settings shows "Synced, with changes still waiting" and iCloud's reason.

**Compare the screenshots with the real app (15 minutes).** The Paper sets are the real app rendered in a browser. In the
TestFlight build, open the timer and Tonight on your iPhone and on an iPad next to `package/screenshots/paper/`. Expect one
difference: the system tab bar, near the top on iPad and at the bottom on iPhone, is not in the images. If anything else differs,
have an agent session fix the frames before you submit.

## 7. Create the app record (10 minutes)

[appstoreconnect.apple.com](https://appstoreconnect.apple.com), Apps, plus, New App.

| Field | Value |
|---|---|
| Platform | iOS |
| Name | `LISTING.md`, App name |
| Primary language | English (U.S.) |
| Bundle ID | `com.jonahrothman.nightturn` |
| SKU | `nightturn` (registered 2026-12-20; never shown to customers and cannot be changed) |

Created 2026-12-20 with SKU `nightturn`.

## 8. Paste the packet in (30 to 45 minutes)

Follow [`CONNECT-GUIDE.md`](CONNECT-GUIDE.md): every field in dashboard order, with the text to paste, and the five things to
settle before you submit. The reasons behind the copy are in `LISTING.md`, `KEYWORDS.md` and `PRIVACY.md`.

Screenshots, from `package/screenshots/paper/`, 01 to 07 in order in every slot:

| App Store Connect slot | Folder | Pixels | Needed |
|---|---|---|---|
| iPhone with Dynamic Island (medium display) | `iphone-6.3/` | 1206 x 2622 | Required |
| iPhone with Dynamic Island (large display) | `iphone-6.9/` | 1320 x 2868 | Optional |
| iPad 13" display | `ipad-13/` | 2064 x 2752 | Required, the app runs on iPad |
| iPhone Duo, inner and outer display | `iphone-duo-inner/`, `iphone-duo-outer/` | 2007 x 2853, 1398 x 2034 | Optional until April 2027 |

The iPad and Duo folders arrive with PR #47. The older `appstore/screenshots/` folder has no iPad set and is not the one to upload.
Once a version with iPad support is on the App Store, later versions can't drop it.

## 9. Submit (5 minutes; review usually takes a day or two)

Add for Review, then Submit. If it is rejected, the message names a guideline; fix, rebuild if code
changed, and resubmit. After approval, press Release.
