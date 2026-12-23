# App Privacy answers

## What to click

App Store Connect, **App Privacy**:

1. Privacy Policy URL: `https://nightturn.jonahrothman.com/privacy` (the policy is `site/privacy.html`).
2. "Do you or your third-party partners collect data from this app?" **No, we do not collect data from this app.**
3. Publish. The product page then reads **Data Not Collected**.

Leave "User Privacy Choices URL" empty. No App Tracking Transparency prompt: nothing is tracked.

## Why that is the honest answer

Apple's definition: "'Collect' refers to transmitting data off the device in a way that allows you
and/or your third-party partners to access it for a period longer than what is necessary to service
the transmitted request in real time." And partners are "analytics tools, advertising networks,
third-party SDKs, or other external vendors whose code you've added to your app."
([source](https://developer.apple.com/app-store/app-privacy-details/), read 2026-12-08)

| What the app does | Effect |
|---|---|
| Books, sessions, laps, notes, ratings, goals and settings are kept in SQLite on the phone | Processed only on device, so not collected |
| No accounts, no server of yours | You receive nothing |
| iCloud sync stores the library in the reader's own private CloudKit database | Held by Apple under the reader's Apple Account. You cannot read a user's private database, so it is not collected by you |
| The camera reads a book's barcode for its ISBN | Processed on the device; no image is kept or sent |
| No analytics, advertising, crash or attribution SDKs in `package.json` | No partner receives anything |
| Book search, genres, suggestions and covers are requested from openlibrary.org and covers.openlibrary.org | Sends search words, titles, authors, subjects or ISBNs, plus the IP address any request carries. Open Library has no code in the app and you cannot access its logs |
| Exact editions by ISBN, missing covers and a second set of ratings are requested from Google Books (googleapis.com, books.google.com) | Sends titles, authors or ISBNs, plus the IP address. No Google SDK in the app, only plain web requests, so nothing is collected by you |
| A book's default cover is the publisher's artwork from Apple's iTunes Search API (itunes.apple.com, images from mzstatic.com) | Sends a title and author, plus the IP address. Plain web requests with no Apple account or SDK involved, so nothing is collected by you |
| "Read reviews on Goodreads" opens goodreads.com in an in-app Safari view when tapped | Sends the ISBN or title in the link, nothing else |
| Export and import use the share sheet and the Files picker | The reader decides where the file goes |
| iCloud or computer backups may include the app's data | Managed by the reader and Apple, not collected by you |
| Settings opens your privacy and support pages in an in-app Safari view | Nothing is added to the link |

**iCloud sync, checked against the same definition:** the private database belongs to the reader's
Apple Account. The developer can see the schema in the CloudKit Console but not anyone's records, and
Apple is the reader's own provider rather than a partner whose code you added. So it stays "Data Not
Collected". The policy still says plainly that the library goes to the reader's iCloud.

**The one judgement call:** some of those lookups are built from books on the reader's shelves, and
the Internet Archive may keep server logs. By Apple's definitions it is not your partner, so "Data
Not Collected" stands, and the privacy policy says plainly what is sent. If you ever add a server,
a proxy for lookups, or any SDK, redo this page.

**For the website:** use hosting with visitor analytics turned off. The policy promises no trackers.

## Privacy manifest and required reason APIs

Declared in `app.json` under `ios.privacyManifests`, which generates `PrivacyInfo.xcprivacy`:

- `NSPrivacyTracking`: false. Tracking domains: none. Collected data types: none.

| API category | Declared reason | Also named by these libraries' own manifests |
|---|---|---|
| User defaults | CA92.1 | React Native, expo-constants, expo-system-ui |
| File timestamp | C617.1 | React Native (C617.1); expo-file-system names 0A2A.1 and 3B52.1 |
| System boot time | 35F9.1 | React Native |
| Disk space | E174.1 | expo-file-system (E174.1 and 85F4.1) |

The extra expo-file-system codes are not declared by the app. It only reads files inside its own
container (the Files picker copies a chosen file into the cache first) and never shows disk space.
Apple's reason-code page would not load during this run, so the meaning of each code was not
re-checked. If Apple emails an `ITMS-91053` warning after upload, add the reason it names to
`app.json` and rebuild.

**Not verified:** no iOS binary has been built, so the merged manifest has not been inspected. In
Xcode's Organizer (or by unzipping the `.ipa`) you can confirm `PrivacyInfo.xcprivacy` is present.

## Related build settings

- One usage description, `NSCameraUsageDescription`, for the barcode scanner (set by the
  `expo-camera` plugin in `app.json`). No microphone.
- One entitlement group, iCloud (CloudKit) with container `iCloud.com.jonahrothman.nightturn`, from
  `modules/marginalia-sync/app.plugin.js`. No background modes.
- Local network keys come only from the development client and are stripped from release builds.
- `usesNonExemptEncryption: false`.
- Production builds leave your library out (`EXPO_PUBLIC_INCLUDE_SEED=0` in `eas.json`).
