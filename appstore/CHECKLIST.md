# Your steps to submission

In order. Times are rough estimates. The only required cost is Apple's 99 USD a year, unless you
buy hosting, a mailbox or extra EAS builds. Run commands from the project folder.

## 0. Decide (15 minutes)

Settle the name, category (Books, then Productivity), age rating (4+, or 9+ to allow for unfiltered
Open Library results) and whether the screenshots keep real publishers' covers. Anything that changes
what the screenshots show belongs before step 6.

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

## 4. Set up EAS (15 minutes; free tier, see expo.dev/pricing)

    npm install -g eas-cli
    eas login
    eas init                    # adds a project id to app.json; commit it

## 5. Build for your own phone (about 30 minutes)

    eas device:create
    eas build --profile preview --platform ios

Includes your library, so keep it to yourself.

## 6. Production build and upload (about 1 hour, mostly waiting)

    eas build --profile production --platform ios
    eas submit --profile production --platform ios

- Needs: your Apple sign-in when asked. EAS can make the certificates, the App Store Connect API
  key and, if you have not done step 7 yet, the app record.
- `eas submit` uploads to TestFlight. It does **not** send the app to review.
- Apple then processes the build, usually within an hour.
- Install it from TestFlight. It should start empty. Run the walkthrough in `REVIEW-NOTES.md`.

**Re-take the screenshots from the phone (recommended, 30 minutes).** The current set is the real
app rendered in a browser. On an iPhone that takes 1206 x 2622 screenshots (for example 16 Pro or
17) or 1320 x 2868 (Pro Max), screenshot the six screens, save them over the matching names in
`appstore/raw/iphone-6.3/` or `iphone-6.9/`, then:

    npm run appstore:screenshots -- --compose

Keep `--compose`: without it the browser captures overwrite yours. To have your library on screen,
use the preview build from step 5.

## 7. Create the app record (10 minutes)

[appstoreconnect.apple.com](https://appstoreconnect.apple.com), Apps, plus, New App.

| Field | Value |
|---|---|
| Platform | iOS |
| Name | `LISTING.md`, App name |
| Primary language | English (U.S.) |
| Bundle ID | `com.jonahrothman.nightturn` |
| SKU | `nightturn-ios` (never shown to customers; it cannot be changed after the app record exists) |

If `eas submit` already created it, check these instead.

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
| Version 1.0 | Promotional Text, Description, Keywords | `LISTING.md` |
| Version 1.0 | Support URL, Marketing URL | `LISTING.md` |
| Version 1.0 | Copyright, Version | `LISTING.md` |
| Version 1.0 | Build | the one from step 6 |
| Version 1.0 | App Review Information | `REVIEW-NOTES.md` |
| Version 1.0 | Release | Manually release this version |

No iPad screenshots: the app is iPhone only.

## 9. Submit (5 minutes; review usually takes a day or two)

Add for Review, then Submit. If it is rejected, the message names a guideline; fix, rebuild if code
changed, and resubmit. After approval, press Release.
