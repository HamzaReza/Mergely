// Firestore rules tests (emulator). Run with `yarn rules:test`.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/firebase/__tests__/**/*.test.ts'],
  transform: { '^.+\\.tsx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
};
