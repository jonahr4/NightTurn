# 2026-12-24, claude, nightturn-icloud-wording

Read first: `sessions/2026-12-24-claude-nightturn-appstore-complete.md`

## Goal
Close the note left on PR #47: with iCloud on, the backup reminder still said sessions are "only on this device".

## Did
- `libraryPlace` (`lib/syncStatus.ts`) says where the library is from the last sync result: `device`, `icloud` or `unsure`. `backupLine` takes it, on Tonight and in Settings, Your data.
- The Export and import note has its own wording once the library is synced.
- `web/Landing.tsx` said the library stays on your phone; it now mentions iCloud, like `site/index.html`.
- Tests for each state and each line. Typecheck clean, Jest 73 suites, 949 tests.

## Decisions
- Not keyed on the store's `cloud` flag: it only means the build can sync, and stays true when signed out, offline or refused.
- Offline, partly synced, or signed out after syncing: the line claims neither place.
- Left alone because they are right: `LOCAL_ONLY` in `lib/syncStatus.ts` (builds without iCloud only), Settings About, the welcome screen, the support, privacy and listing copy on PR #46's branch.
- No App Store frame shows the reminder, so none was retaken.

## Open items
- iCloud state seen only in the browser preview with a forced "synced" state, not on a device.
- Jonah's newer comment on PR #47 (Dec 24, 10:47 PM ET: banners, header and search bar in the Paper style) was outside this brief and is not started.

## Pointers
- PR #47 reply, Dec 24.
