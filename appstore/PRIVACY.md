# App Privacy answers

## What to click

App Store Connect, **App Privacy**:

1. Privacy Policy URL: `https://marginalia.jonahrothman.com/privacy` (placeholder until hosted).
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
| No analytics, advertising, crash or attribution SDKs in `package.json` | No partner receives anything |
| Book search, genres, suggestions and covers are requested from openlibrary.org and covers.openlibrary.org | Sends search words, titles, authors, subjects or ISBNs, plus the IP address any request carries. Open Library has no code in the app and you cannot access its logs |
| Export and import use the share sheet and the Files picker | The reader decides where the file goes |
| iCloud or computer backups may include the app's data | Managed by the reader and Apple, not collected by you |
| Settings opens your privacy and support pages in an in-app Safari view | Nothing is added to the link |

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

- No `NS...UsageDescription` keys, no entitlements, no background modes (checked with
  `expo config --type introspect` during the build phase).
- Local network keys come only from the development client and are stripped from release builds.
- `usesNonExemptEncryption: false`.
- Production builds leave your library out (`EXPO_PUBLIC_INCLUDE_SEED=0` in `eas.json`).
