// Small facts about the platform the app is drawn on, kept pure so they can be tested.

/**
 * The corner radius the native segmented control draws itself with. iOS 26 made it a
 * capsule; iOS 13 to 18 use a 9 point rounded rectangle, as does the JavaScript control on
 * web and Android.
 */
export function segmentRadius(os: string, version: string | number, height: number): number {
  const major = typeof version === 'number' ? version : Number.parseInt(version, 10);
  return os === 'ios' && Number.isFinite(major) && major >= 26 ? height / 2 : 9;
}
