module.exports = {
  projects: [
    {
      // Pure engine tests: plain Node, no React Native preset.
      displayName: 'sim',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/__tests__/sim/**/*.test.ts'],
      transform: { '^.+\\.tsx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      testMatch: ['<rootDir>/__tests__/app/**/*.test.ts?(x)'],
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^@shared/(.*)$': '<rootDir>/shared/$1' },
    },
  ],
};
