// Why this build can or can't sync, told apart so Settings can say what to do about it.
// Pure, so the decision is tested without a phone; `native.ts` gathers the facts.

/**
 * - `ready`: an iOS build with the iCloud module and its container key.
 * - `otherPlatform`: the web or Android, which have no iCloud.
 * - `expoGo`: Expo Go, which can't load the app's own native modules.
 * - `noModule`: an iOS build made without the iCloud module (made before it existed, or
 *   without prebuild).
 * - `noContainer`: the module is there but the Info.plist key the config plugin writes is not,
 *   so the build has no iCloud entitlement either.
 */
export type CloudBuild = 'ready' | 'otherPlatform' | 'expoGo' | 'noModule' | 'noContainer';

export function cloudBuildOf(facts: { os: string; expoGo: boolean; module: boolean; container: boolean }): CloudBuild {
  if (facts.os !== 'ios') return 'otherPlatform';
  if (facts.expoGo) return 'expoGo';
  if (!facts.module) return 'noModule';
  if (!facts.container) return 'noContainer';
  return 'ready';
}
