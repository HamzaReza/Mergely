module.exports = {
  projects: [
    {
      displayName: 'sim',
      testEnvironment: 'node',
      roots: ['<rootDir>/shared', '<rootDir>/__tests__/sim'],
      transform: { '^.+\\.tsx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      roots: ['<rootDir>/src', '<rootDir>/__tests__/app'],
    },
  ],
};
