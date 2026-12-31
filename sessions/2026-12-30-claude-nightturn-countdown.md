# 2026-12-30, claude, nightturn-countdown

Brief: reading-app-attempts/nightturn-countdown-start-timer-2026-12-30.md

## Goal
A 3, 2, 1 in a filling ring, with haptics, between Start the clock and the timer.

## Did
- `lib/countdown.ts` (counts, haptics, skip, cancel), `components/Countdown.tsx` (ring and numbers), shown by `screens/Start.tsx` over its form.
- `startTimer` and the timer screen are unchanged. `tests/countdown.test.ts`, `docs/design.md`.

## Decisions
- It covers the Start sheet instead of being its own screen, so pulling the sheet down cancels and Cancel finds the form as it was.
- Leaving the app mid count starts the clock: someone who taps Start and locks the phone is reading.
- Resuming a paused timer does not count down.

## Open items
- The haptics need a real phone. Everything else was seen on the iPhone simulator (iOS 26.5), Night and Paper.

## Pointers
- Pictures: `overnight/pr-screenshots-countdown-start-timer-2026-12-30`.
