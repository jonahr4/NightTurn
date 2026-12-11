# App preview: plan and mockup

**`preview-mockup.mp4` is a DRAFT MOCKUP and cannot be submitted.** It is stitched from screens
of the app's web build captured in a headless browser (the mini has no Xcode or simulator). Apple
requires previews to use "footage captured on device". It is here so you can judge the story,
pacing and captions before anyone records the real thing.

- `preview-mockup.mp4`: 886 x 1920, 30 fps, H.264, 22.7 s, no audio.
- `poster.png`: the first frame, the one shown when video doesn't autoplay.
- `storyboard.png`: one frame from each scene, for looking at without playing anything.

## Storyboard (about 23 s)

| Time | Scene | Caption | What it shows |
|---|---|---|---|
| 0 to 6 s | Timer | Tap Lap every ten pages | The lap clock ticking mid-lap, splits against your usual pace |
| 6 to 12 s | Pace | Watch your real pace improve | "You read 21% faster than when you started", then a slow scroll to the session chart |
| 12 to 17 s | Finish | Know the night you will finish | Tonight, gliding to Finish by Dec 13 and "On pace" |
| 17 to 20 s | Shelf | Chase your best reading year | The 2020 shelf of spines |
| 20 to 23 s | End card | NightTurn, A stopwatch for your reading | Icon and name; loops back to the timer |

Crossfades between scenes, no quick cuts, legible with the sound off, as Apple suggests.

## What the mockup shows vs what a real preview needs

| | Mockup | Real preview |
|---|---|---|
| Footage | Browser captures of the web build, one frame per second on the timer, scripted scrolls | Screen recording on an iPhone (or simulator) of the native build, real touches |
| Status bar | Drawn | Real; set it to a clean state (full battery, 9:41 or similar) |
| Fonts and controls | Web rendering of the app | Native iOS rendering (looks slightly different, e.g. date pickers) |
| Data | Seed library (your real reading), clock pinned to Dec 5 | Same seed is fine, recorded on device |
| Audio | None | Needs a stereo AAC track; silence or a soft loop. App Store Connect expects one |
| Length | 22.7 s | 15 to 30 s |
| Captions and frame | Caption band above a scaled screen | Allowed ("graphic elements"); keep them, or go full screen |
| "DRAFT MOCKUP" tag | Yes | Remove |

## How to make the real one later

1. Build the app for a device or simulator (needs a Mac with Xcode, or an EAS development build on your iPhone).
2. Load the seed library, set Red Rising's finish date, start a session.
3. Screen record each scene (Control Center, or `xcrun simctl io booted recordVideo`).
4. Cut to the storyboard above at 886 x 1920, 30 fps, add the caption band, add a silent stereo track, export H.264.
5. Upload in App Store Connect next to the screenshots; pick the poster frame.

`scripts/encode-preview.swift` (AVFoundation, no ffmpeg) is what encoded the mockup from PNG frames.
