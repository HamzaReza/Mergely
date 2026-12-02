const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'functions/lib/*', 'functions/src/sim/*', 'coverage/*'],
  },
  {
    // Text goes through the design system's Text, which applies the app typefaces (src/ui/fonts.ts).
    files: ['app/**/*.tsx', 'src/ui/**/*.tsx', 'src/game/**/*.tsx'],
    ignores: ['src/ui/Text.tsx', 'app/dev/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message: "Import Text from '@/ui/Text' so it uses the app's typeface.",
            },
          ],
        },
      ],
    },
  },
  {
    // jest.mock factories have to use require().
    files: ['__tests__/**/*.{ts,tsx}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]);
