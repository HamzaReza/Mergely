import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';

// Phase 1 ships English; the other 12 locales arrive in Phase 2 with the
// locale-parity test. Device language falls back to English.
export const SUPPORTED = ['en'] as const;
export type Language = (typeof SUPPORTED)[number];

function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return (SUPPORTED as readonly string[]).includes(code) ? (code as Language) : 'en';
}

export function resolveLanguage(setting: 'system' | string): Language {
  if (setting !== 'system' && (SUPPORTED as readonly string[]).includes(setting)) {
    return setting as Language;
  }
  return deviceLanguage();
}

// eslint-disable-next-line import/no-named-as-default-member -- i18next's documented instance API
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
