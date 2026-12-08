import { defineConfig } from 'vitest/config';

// The seed's calendar days were recorded in Eastern time.
process.env.TZ = 'America/New_York';

export default defineConfig({ test: { include: ['tests/**/*.test.ts'], environment: 'node' } });
