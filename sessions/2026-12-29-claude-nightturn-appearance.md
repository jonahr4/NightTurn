# 2026-12-29, claude, nightturn-appearance

Brief: reading-app-attempts/nightturn-appearance-2026-12-29.md

## Goal
A light, paper-like look, the default dark one, and one that follows the phone.

## Did
- Paper and Night were already in Settings, Appearance. Added System: Paper in Light Mode, Night in Dark Mode, changing live.
- `theme/index.ts` turns System into Paper or Night, so no screen looks at the phone. `theme/system.ts` watches the phone and lets go of the app's hold on native controls.
- New `bar` colour for chart columns, which were too faint on Paper. Same as before on Night and Ember.
- `tests/system-theme.test.ts`, `docs/design.md`.

## Decisions
- Kept Ember and Custom, and the names Night and Paper. Night stays the default.

## Good to know
- `Appearance.setColorScheme('dark')` hides the phone's own mode from the app. System has to call it with 'auto', even when the look on screen does not change.

## Open items
- Not tried on a real phone.
- Live Activities (PR #67) works out its colours itself, so with System it would always be Night. Pass `scheme` from the store to `colorsFor` and `lightFor` there.

## Pointers
- Pictures and the simulator workflow: `overnight/pr-screenshots-appearance-2026-12-29`.
