# Your steps to submission

In order. Times are rough estimates. The only required cost is Apple's 99 USD a year, unless you
buy hosting, a mailbox or extra EAS builds. Run commands from the project folder.

## 0. Decide (15 minutes)

Settle the name, category (Books, then Productivity), age rating (4+, or 9+ to allow for unfiltered
Open Library results) and whether the screenshots keep real publishers' covers. Anything that changes
what the screenshots show belongs before step 5.

## 1. Try it on your phone (30 minutes, free)

    npx expo start --go

Walk through a full night: start a book, lap, add a note, stop, then check Progress and History.

## 2. Put the website and support address online (1 to 2 hours, usually free)

The site is plain HTML in `site/` (product page, privacy, terms, support), with no build step.

- Vercel: import the repo, set Root Directory to `site`, framework preset "Other", and leave Web
  Analytics and Speed Insights off (the policy promises no trackers).
- Add `nightturn.jonahrothman.com` as the project's domain and create the DNS record Vercel shows.
- Make `support@jonahrothman.com` receive mail, or change it.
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

**Re-take the screenshots from the phone (recommended, 30 minutes).** The current set is the real
app rendered in a browser. On an iPhone that takes 1206 x 2622 screenshots (for example 16 Pro or
17) or 1320 x 2868 (Pro Max), screenshot the six screens, save them over the matching names in
`appstore/raw/iphone-6.3/` or `iphone-6.9/`, then:

    npm run appstore:screenshots -- --compose

Keep `--compose`: without it the browser captures overwrite yours. To have your library on screen,
take them from a development build with your library loaded.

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

| App Store Connect page | Field | From |
|---|---|---|
| App Information | Name, Subtitle | `LISTING.md` |
| App Information | Categories, Content Rights | `LISTING.md`, Categories and Other fields |
| App Information | Age Rating questionnaire | `LISTING.md`, Age rating |
| App Information | Digital Services Act trader status (may sit under Business) | `LISTING.md`, Price and availability |
| App Privacy | Privacy Policy URL and data answers | `PRIVACY.md` |
| Pricing and Availability | Price Free, countries, Mac and Vision Pro off | `LISTING.md`, Price and availability |
| Version 1.0 | Screenshots, iPhone with Dynamic Island (medium) | `screenshots/iphone-6.3/`, 01 to 06 in order |
| Version 1.0 | Screenshots, iPhone with Dynamic Island (large) | `screenshots/iphone-6.9/`, 01 to 06 in order |
| Version 1.0 | Screenshots, iPad 13-inch (2064 x 2752 or 2048 x 2732, portrait) | `screenshots/ipad-13/`, 01 to 06 in order |
| Version 1.0 | Promotional Text, Description, Keywords | `LISTING.md` |
| Version 1.0 | Support URL, Marketing URL | `LISTING.md` |
| Version 1.0 | Copyright, Version | `LISTING.md` |
| Version 1.0 | Build | the one from step 5 |
| Version 1.0 | App Review Information | `REVIEW-NOTES.md` |
| Version 1.0 | Release | Manually release this version |

iPad screenshots are required: the app runs on iPad (portrait, full screen). Once a version with
iPad support is on the App Store, later versions can't drop it.

## 9. Submit (5 minutes; review usually takes a day or two)

Add for Review, then Submit. If it is rejected, the message names a guideline; fix, rebuild if code
changed, and resubmit. After approval, press Release.
