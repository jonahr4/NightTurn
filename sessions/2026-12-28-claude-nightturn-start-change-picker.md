# 2026-12-28, claude, nightturn-start-change-picker

Brief: reading-app-attempts/NIGHTTURN-START-CHANGE-PICKER-2026-12-28.md

## Goal
Change on Start reading should not move the form, and should open smoothly.

## Did
- New route `start-book` (`screens/StartBook.tsx`): a native form sheet at 60% height over Start, a grid of covers. Choosing calls `router.dismissTo('/start', { book })`.
- `screens/Start.tsx`: the inline `CoverPicker` is gone. The book comes from the route's `book` param, and the form's values are kept per book.
- `startChoices` puts books in progress before Want to Read.
- `tests/start-change-picker.test.ts` and the Maestro flow `start-change.yaml`.
- PR #68 to main.

## Decisions
- Native sheet over an inline animation, a full-height sheet, a menu or a custom overlay. The reasons are in the PR.

## Good to know
- In an iOS form sheet, a list under a separate header is drawn over that header. Make the list the root and give it a sticky header. The web preview does not show this; an iPhone simulator does.

## Open items
- Not tried on a real phone.

## Pointers
- Pictures and the simulator workflow: `overnight/pr-screenshots-start-change-picker-2026-12-28`.
