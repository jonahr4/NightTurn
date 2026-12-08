# Build log

Overnight run, 2026-12-08. Built with Claude Sonnet 5.5.

## Stack

Expo SDK 58 (no fallback to 57 was needed), React Native 0.88, TypeScript 6, Expo Router with
NativeTabs, expo-sqlite, FlashList, Zustand, Reanimated, Vitest. No analytics, crash or ad SDKs.

## Order of work

1. Studied `../claude-plus` (read only).
2. App read, `MOBILE-DESIGN.md` and navigation plan.
3. Reading logic, SQLite schema and migrations, timer state, import/export, tests.
4. Open Library client and recommendations.
5. Screens, navigation, public pages, icons, app and EAS config.
6. Verification in a browser preview, then fixes.

## Decisions

- **Calendar days are the phone's local time.** The web app fixed them to America/New_York,
  which breaks streaks when travelling.
- **One snapshot of the library is re-read after each write.** The data is small and single
  user, and this keeps SQLite the only truth with no cache to invalidate. A lap writes only
  the live-session row.
- **Sheets are native `modal` presentations**, not `formSheet`, for reliable pull to close.
  The timer is a full screen modal so it cannot be swiped away by accident.
- **Sheets track the keyboard height themselves** (`hooks/useKeyboardHeight.ts`).
  KeyboardAvoidingView measures from the wrong origin inside an iOS sheet.
- **Custom covers come from Files**, not the photo library, so the app needs no permission.
- **Night, Ember and Paper** appearances are kept from the web app. Night is the default.
- **The seed library is bundled in development and preview builds and left out of
  production** (`EXPO_PUBLIC_INCLUDE_SEED=0` in `eas.json`), so your history is not shipped
  to strangers. Checked by exporting the iOS bundle both ways and searching it.
- **The website build swaps every app screen for a stand-in** (`metro.config.js`), so the
  export has the landing, privacy and support pages and no app or database code.
- **Policy text lives only on the website.** The app opens the hosted page.
- **App Transport Security** is set to block arbitrary insecure loads.
- **The app icon is redrawn from the mark's outlines** and centred (`scripts/make-icons.py`),
  because the web artwork sits off centre under an iOS corner mask.
- **No React Compiler** for now. Nothing needed it.

## Changed from the brief

- Nothing was deployed and no git remote exists, per the additions to the brief.
- Added a "recover" sheet and a local browser preview of the whole app
  (`npm run preview:app`), because this Mac has no Xcode or iOS simulator.
- No session log was written to `~/server/agent-context/sessions/`: the task said to stay
  inside this directory.

## Problems found and fixed

- SDK 58 needs a custom `+html.tsx` to render the router's head and body nodes. Without them
  the web pages shipped with no scripts.
- Titles on the public pages needed a plain `<title>` element.
- The dev server's server rendering fails on lazily bundled routes ("Requiring unknown
  module"). The app preview therefore builds as a single page. The static website export is
  not affected.
- Disabled buttons looked enabled (the press animation overrode their opacity).
- Expo Doctor caught a missing `expo-font` peer dependency that could crash a real build.

## Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | passes |
| `npm test` | 35 tests pass, including the seed totals (4 sessions, 75 pages, 5091 s) |
| `npx expo install --check` | up to date |
| `npx expo-doctor` | 20 of 20 |
| `npx expo export -p web` | succeeds |
| `npx expo export -p ios` | succeeds, with and without the seed |
| Metro (Expo Go mode) serves the iOS bundle | yes |
| `expo config --type introspect` | no background modes, no entitlements; local network keys only from the dev client, which strips them from release builds |
| Browser preview | boots with the seed; see below |

Exercised in the browser preview (headless Chrome, iPhone-sized): Tonight, start, lap, note,
stop, recap, finishing a book, recovery after a reload, shelves, book page, all three
Progress views, History, deleting a session, goals, year in review, Open Library search and
adding a book, Discover online and offline, Night and Paper, a small-phone timer.

**Not run anywhere: a real iPhone or an iOS simulator.** Native tab bar, large titles, sheet
stacking, keyboard behaviour, haptics, keep-awake, SF Symbols, date pickers, the share
sheet, the document picker and on-disk cover caching have not been seen working. Import and
export logic is unit tested, but was not driven through the UI. Neither were edition and
cover changes or saving edited book details.

`npm audit` reports 3 moderate advisories inside Expo's own build tooling.
