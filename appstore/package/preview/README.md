# App preview: storyboard and mockup (Dec 24 refresh)

**`preview-mockup.mp4` is a DRAFT MOCKUP and cannot be submitted.** It is stitched from screens of
the app's web build, captured in a headless browser (the mini has no Xcode or simulator). Apple
requires previews to be real recordings of the app: guideline 2.3.4, "previews may only use video
screen captures of the app itself", and the product page guide, previews "use footage captured on
the device" (RESEARCH.md, R9). It is here so you can judge the story, pacing and captions, and decide
whether a real recording is worth making.

Scene order follows the screenshots (timer, shelf, Discover, Tonight, then speed).

- `preview-mockup.mp4`: 886 x 1920, 30 fps, H.264, about 25 s, no audio track.
- `poster.png`: the first frame, the one shown when the video doesn't autoplay.
- `storyboard.png`: the settled frame of each scene, for looking at without playing anything.

## Storyboard (about 25 s)

| Time | Scene | Caption | What it shows |
|---|---|---|---|
| 0 to 6 s | Timer | Time every ten pages | The lap clock ticking mid lap in Sunrise on the Reaping, splits against your usual pace |
| 6 to 8 s | Shelf | Read more books every year | The 2026 shelf of spines, two full rows, and the goal forecast |
| 8 to 14 s | Discover | Find your next great book | Popular this week, gliding down to more by authors you rated |
| 14 to 16 s | Tonight | Keep your streak going | Tonight: the book, the streak, Start reading |
| 16 to 18 s | Speed | Watch yourself read faster | "Your last four sessions are ...% faster than your first four" |
| 18 to 22 s | Months | Quicker every month | A slow scroll down the same screen to the months chart |
| 22 to 25 s | End card | NightTurn, Read faster. Read more. | Icon and name; loops back to the timer |

Crossfades between screens, no quick cuts. The captions sit in a band above the screen, so they
never cover the app's buttons, and everything reads with the sound off (Apple: muted by default).

## What the mockup shows vs what a real preview needs

| | Mockup | Real preview |
|---|---|---|
| Footage | Browser captures of the web build, one frame per second on the timer, scripted scrolls | A screen recording of the native app on an iPhone (or the iOS Simulator), real touches |
| Device build | None | A development or TestFlight build on a device, or a simulator build (needs a Mac with Xcode, or an EAS build) |
| Status bar | Drawn | Real. Clean it first: full battery, full signal, 9:41 (`xcrun simctl status_bar booted override --time 9:41 --batteryLevel 100 --cellularBars 4`) |
| Fonts and controls | Web rendering of the app | Native iOS rendering (slightly different, e.g. tab bar and pickers) |
| Data | Demo library from `appstore/package/seed/`, clock pinned to Dec 10, 2026 | Same demo library, imported as a backup on the device (Settings, Data) |
| Audio | None | A stereo AAC track (256 kbps, 44.1 or 48 kHz) must be present and enabled: silence or a soft loop |
| Length | about 25 s | 15 to 30 s |
| Captions and frame | Caption band above a scaled screen | Allowed ("textual overlays"); keep them, or go full screen at 886 x 1920 |
| "DRAFT MOCKUP" tag | Yes | Remove |

## How to make the real one

1. Build the app for a device or the simulator.
2. Import `appstore/package/seed/library.json` as a backup, so the screens match the screenshots.
3. Screen record each scene (Control Center on the phone, or `xcrun simctl io booted recordVideo`).
4. Cut to the storyboard at 886 x 1920, 30 fps, add the caption band and a stereo audio track, export H.264.
5. Upload in App Store Connect next to the screenshots and pick the poster frame.

`scripts/encode-preview.swift` (AVFoundation, no ffmpeg) is what encoded the mockup from PNG frames.
