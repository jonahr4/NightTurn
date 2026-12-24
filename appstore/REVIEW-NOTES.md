# App Review information

## Sign-in

Untick **Sign-in required**.

## Contact

First name, last name, phone and email: yours. They go to Apple only and are not written here.

## Notes (limit 4000 bytes)

Paste into App Review Information, Notes.

```
NightTurn is a private reading timer and book log for iPhone and iPad. There is no sign-in, account, purchase or advertising, so no demo account is needed. A new install starts empty.

Core loop, about two minutes, works offline:

1. On first launch a short welcome appears. Tap "Skip, take me in".
2. Open the Books tab and tap "Add a book".
3. Choose "By hand". Title: Test Book. Total pages: 30. Tap "Add book". The book's page opens.
4. Tap "Start reading", then "Start the clock".
5. Wait at least 5 seconds, then tap the large orange "Lap" button. It records pages 0 to 10. A tap within 3 seconds of the last one is ignored on purpose, to forgive accidental double taps.
6. Tap "Stop and log". Under "Stopped on", enter 30 and tap "Log session".
7. That was the last page, so "You finished it" appears. Tap "Done".
8. The Progress tab shows the finished book under Books, and the History tab lists the session. History may say "One session looks off": the app is noticing that 30 pages in a few seconds is unusually fast. That is expected in this test.

To try the online parts: open Discover, or search in "Add a book" by title, author or ISBN. Results come from public book catalogues (Open Library, Google Books and Apple's iTunes Search). No login is needed.

Other things to know:
- Camera: used only if you tap "Scan the barcode" to read a book's ISBN. Nothing is recorded or kept.
- iCloud: if the device is signed in, the library syncs through the user's own private CloudKit database. The app works fully without it. Status is in Settings, Your data.
- Discover shows titles, descriptions and covers from Open Library, a public catalogue. The user can press and hold a book to hide it. Users cannot post or share anything in the app.
- Goodreads: the user can import a CSV file they exported themselves, and can open a book's Goodreads page in Safari view. The app does not use a Goodreads API or login.
- No background modes. The timer is worked out from saved timestamps, so it stays correct after the phone is locked.
- Privacy policy and support links are in Settings (the gear at the top).
```

## For you, not for Apple

- Every step was run on 2026-12-24 in the browser preview of `release/1.0.0`, starting with an empty library, and worked as written.
- Not run on a phone or iPad, and the camera and iCloud can't be tested in the browser. Do the steps once on TestFlight before submitting.
