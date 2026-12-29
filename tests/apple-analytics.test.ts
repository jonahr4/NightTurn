// What Apple's own analytics depend on, and the promise they must not cost (appstore/ANALYTICS-IDEAS.md).
import { describe, expect, test } from '@jest/globals';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import app from '../app.json';
import eas from '../eas.json';
import pkg from '../package.json';

const site = join(__dirname, '..', 'site');
const links = readdirSync(site)
  .filter((f) => f.endsWith('.html'))
  .flatMap((f) => readFileSync(join(site, f), 'utf8').match(/<a\b[^>]*href="https:\/\/apps\.apple\.com[^>]*>/g) ?? []);

describe("Apple's own analytics", () => {
  test('App Store builds carry the crash symbols for the prebuilt React Native framework', () => {
    expect(eas.build.production.env.RCT_SYMBOLICATE_PREBUILT_FRAMEWORKS).toBe('1');
  });

  // The site sends no referrer anywhere else (site/vercel.json). Apple's Sources page names the website a tap came from.
  test("the website's App Store links say which site they are on, and nothing more", () => {
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toContain('referrerpolicy="origin"');
  });
});

describe('No analytics in the app', () => {
  test('no analytics, crash upload or attribution package', () => {
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(names.filter((n) => /analytics|sentry|bugsnag|crashlytics|firebase|amplitude|mixpanel|posthog|segment\.|appsflyer|adjust|branch|datadog|expo-observe|expo-insights|tracking-transparency/i.test(n))).toEqual([]);
  });

  test('the privacy manifest declares no tracking and no collected data', () => {
    const manifest = app.expo.ios.privacyManifests;
    expect(manifest.NSPrivacyTracking).toBe(false);
    expect(manifest.NSPrivacyTrackingDomains).toEqual([]);
    expect(manifest.NSPrivacyCollectedDataTypes).toEqual([]);
  });
});
