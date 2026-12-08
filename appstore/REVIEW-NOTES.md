# App Review information

## Sign-in

Untick **Sign-in required**.

## Contact

First name, last name, phone and email: yours. They go to Apple only and are not written here.

## Notes

Limit 4000 bytes. Draft: **1733**. Paste into App Review Information, Notes.

```
Marginalia is a private reading timer and book log. No sign-in, account, demo credentials, purchases or ads. All data is stored on the device. A new install starts empty.

Core loop, about two minutes, works offline:

1. Open the Books tab and tap "Add a book". (Or tap + at the bottom of that tab.)
2. Choose "By hand". Title: Test Book. Total pages: 30. Tap "Add book". The book page opens.
3. Tap "Start reading", then "Start the clock".
4. Wait a few seconds, then tap the large orange "Lap" button. It records the split for pages 0 to 10. Taps less than 3 seconds apart are ignored on purpose, to forgive accidental double taps.
5. Tap "Stop and log". Under "Stopped on", enter 30 and tap "Log session".
6. Because that was the last page, "You finished it" appears. Rate it if you like, then tap "Done".
7. The Progress tab now shows the finished book on the shelf (Books view); History lists the session.

To try the catalogue instead (needs a connection): in "Add a book", search a title, author or ISBN. Results come from Open Library (openlibrary.org), a free public book catalogue run by the Internet Archive. The app needs no key or login for it.

Other things to know:
- No system permissions are requested. Importing a backup or a Goodreads CSV, and choosing a custom cover, use the system Files picker.
- No background modes. The timer is computed from saved timestamps, so it stays correct after locking the phone. The screen is kept awake while the timer runs.
- Progress, Books view compares this year with a past year (default 2020, 50 books). It is a personal target, editable under "Change what you are measuring against". It is not a contest.
- Privacy policy and support links are in Settings (gear on Tonight).
```

## For you, not for Apple

- Steps 1 to 7 were run on 2026-12-08 against a build without your library, in the browser preview.
  Button names were read from that run and the source. Run them once on your phone before submitting.
- If you change the default benchmark (see `../TO-MACKY-APPSTORE.md`), update the note about it.
