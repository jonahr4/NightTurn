# The Live Activity

While a session is timing, iOS shows it on the Lock Screen and in the Dynamic Island: the book,
the lap, its clock, and whether the lap is ahead of or behind the usual pace. Pause, Resume and
Lap work there without opening the app. Settings, Reading, Timer turns it off.

## How it is built

`expo-widgets`, Expo's own package for widgets and Live Activities (SDK 58 line). Its config
plugin adds the widget extension, and the layout is a TSX function drawn with SwiftUI.

| File | What it does |
|---|---|
| `lib/activity/state.ts` | Turns the live session into what the activity shows. Pure. |
| `lib/activity/layout.tsx` | The Lock Screen, Dynamic Island and Smart Stack layouts. Runs in the widget process, so it can only use its props. |
| `lib/activity/controller.ts` | Starts, updates and ends the one activity. |
| `lib/activity/taps.ts` | Runs a button tap through the Timer's own pause, resume and lap actions, at the moment it was tapped. |
| `lib/activity/start.ios.ts` | Connects the above to iOS. Loaded by `index.ts`, before any screen. |
| `modules/live-taps/` | Native (Swift). Keeps each tap, and the app awake, until JavaScript has dealt with it. |

## Things worth knowing

- **Nothing polls.** The clocks are SwiftUI timer texts that iOS counts by itself. The app sends
  an update only on a lap, pause, resume, undo, restart, -15s or +15s, or lap size change.
- **A lap turns to Behind with the app asleep.** The moment the lap passes the time to beat is sent
  as the activity's stale date. iOS redraws then, and the layout reads `isStale`. In the simulator
  iOS never did so within 2 minutes of the last update, so a very short lap turns late. Until it
  does, the line says "0:00 left to beat 10:00".
- **Why `live-taps` exists.** `expo-widgets` tells JavaScript about a tap, keeps nothing, and calls
  the tap finished at once. If iOS has closed the app, a tap starts it in the background, but React
  Native only starts with a screen. `live-taps` saves the tap, starts React Native without a screen,
  and holds the tap open until the Lock Screen shows the result, so iOS does not slow the app down
  halfway. It listens for a notification `expo-widgets` does not document;
  `tests/live-activity.test.ts` fails if an update changes it.
- **Development builds** do not start JavaScript in the background (the dev launcher picks the
  bundle), so with the app closed a tap waits until it is opened. Test that case on a `preview`
  build.
- **iOS limits.** Buttons need iOS 17; iOS 16 shows the activity without them. iOS ends an activity
  after 8 hours. One that was swiped away does not return until the next session.
- **Android** leaves `expo-widgets` out (`expo.autolinking` in `package.json`), and Expo Go has no
  widgets module, so nothing happens in either.

## Building it

The widget extension is a second app ID, `com.jonahrothman.nightturn.ExpoWidgetsTarget`, and both
share the app group `group.com.jonahrothman.nightturn`. The first build has to be run by hand
(`eas build --profile preview --platform ios`) and signed in to Apple when asked, so EAS can
register them and make the new provisioning profile. Builds that cannot ask, such as the release
workflow, work after that.
