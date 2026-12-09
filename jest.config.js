// The seed's calendar days were recorded in Eastern time.
process.env.TZ = 'America/New_York';

/** @type {import('jest').Config} */
module.exports = {
  // Reading logic and the database run in Node, on node:sqlite. Component tests, when they
  // come, get their own project on the jest-expo/ios preset.
  preset: 'jest-expo/node',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
};
