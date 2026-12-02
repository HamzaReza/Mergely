// Tests run in a time zone with daylight saving, so local-time rules are exercised.
process.env.TZ = 'Europe/Berlin';

const aliases = {
  '^@/(.*)$': '<rootDir>/src/$1',
  '^@shared/(.*)$': '<rootDir>/shared/$1',
};

module.exports = {
  projects: [
    {
      // Pure engine and logic tests: plain Node, no React Native preset.
      displayName: 'logic',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/__tests__/sim/**/*.test.ts', '<rootDir>/__tests__/logic/**/*.test.ts'],
      transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
      moduleNameMapper: aliases,
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/__tests__/app/**/*.test.ts?(x)'],
      setupFiles: [
        '<rootDir>/__tests__/app/setup.ts',
        '<rootDir>/node_modules/@react-native-google-signin/google-signin/jest/build/jest/setup.js',
      ],
      resolver: 'react-native-worklets/jest/resolver.js',
      moduleNameMapper: aliases,
    },
  ],
};
