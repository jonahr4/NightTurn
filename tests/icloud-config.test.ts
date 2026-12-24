// The iCloud wiring a phone build depends on, checked without building: the strings agree,
// and there is an EAS profile that can actually install on a phone.
import { describe, expect, test } from '@jest/globals';
import app from '../app.json';
import eas from '../eas.json';

const withMarginaliaSync = require('../modules/marginalia-sync/app.plugin.js');

describe('iCloud configuration', () => {
  const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === './modules/marginalia-sync/app.plugin.js') as [string, { container: string }] | undefined;

  test('the sync plugin is wired, with the container named after the bundle id', () => {
    expect(plugin).toBeDefined();
    expect(app.expo.ios.bundleIdentifier).toBe('com.jonahrothman.nightturn');
    expect(plugin![1].container).toBe(`iCloud.${app.expo.ios.bundleIdentifier}`);
  });

  test('a development build can go on a phone, not only the simulator', () => {
    const profile = (eas.build as Record<string, { developmentClient?: boolean; distribution?: string; ios?: { simulator?: boolean }; env?: Record<string, string> }>)['development-device'];
    expect(profile).toMatchObject({ developmentClient: true, distribution: 'internal' });
    expect(profile.ios?.simulator).toBeFalsy();
    expect(profile.env?.MARGINALIA_ICLOUD_ENV).toBe('Development');
  });

  test('preview and production builds use Apple’s default CloudKit environment (Production)', () => {
    const build = eas.build as Record<string, { env?: Record<string, string> }>;
    expect(build.preview.env?.MARGINALIA_ICLOUD_ENV).toBeUndefined();
    expect(build.production.env?.MARGINALIA_ICLOUD_ENV).toBeUndefined();
  });

  test('the plugin refuses a missing container or an unknown environment', () => {
    expect(() => withMarginaliaSync({ name: 'x', slug: 'x' }, {})).toThrow(/set the iCloud container/);
    const before = process.env.MARGINALIA_ICLOUD_ENV;
    process.env.MARGINALIA_ICLOUD_ENV = 'Staging';
    try {
      expect(() => withMarginaliaSync({ name: 'x', slug: 'x' }, { container: 'iCloud.x' })).toThrow(/Development or Production/);
    } finally {
      if (before === undefined) delete process.env.MARGINALIA_ICLOUD_ENV;
      else process.env.MARGINALIA_ICLOUD_ENV = before;
    }
  });
});
