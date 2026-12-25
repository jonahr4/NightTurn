# 2026-12-24, claude, nightturn-appstore-complete

Read first: `sessions/2026-12-24-claude-nightturn-appstore-screenshots-allsizes.md` and, on PR #46's branch, `sessions/2026-12-24-claude-nightturn-appstore-listing.md`

## Goal
Find and finish what the App Store PRs (#46, #47) left incomplete.

## Did
- iPad 13" set checked: 28 images (four looks, seven frames), 2064 x 2752, RGB, no alpha, no duplicates. Nothing was missing; PR #46's docs were out of date.
- App: the whole timer screen now keeps the 640 pt column on iPad. "This phone" is now "this device" in the backup reminder, Settings, Your data, Appearance, the scanner and the welcome screen. With iCloud on, the welcome screen no longer says everything stays on one device.
- Recaptured the iPad and Duo timer frames (01) with the fix. The other six frames were left as they were.
- Removed Lamplight, Callout and Overlay (images, compare strips, and the code that drew them). The image check fails if another look appears.
- Capture script: no longer stops when a page fits the screen without scrolling.
- On PR #46's branch: CHECKLIST, CONNECT-GUIDE and LISTING point to the real sets; the support and privacy pages say how deleting a book really works (privacy page dated December 24).

## Decisions
- "This device" rather than a name per device: right on every device, and Settings already used it.
- No 12.9" or 11" set: Apple's screenshot page (read Dec 24) says scaled 13" screenshots are used.

## Open items
- No simulator comparison: this Mac has only the Command Line Tools (no Xcode, no simctl), and no Expo login for a cloud one. Compare on TestFlight.
- iPadOS shows the tab bar near the top; from the code the page should move below it. Not seen on a device.
- With iCloud on, the backup reminder still says sessions are "only on this device". Not changed.
- Jonah only: support@ mailbox and MX, App Review contact, iCloud on a device, merges, name, subtitle and age rating.

## Pointers
- PR #46 and #47 replies, Dec 24.
