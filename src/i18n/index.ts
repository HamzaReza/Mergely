import { getLocales } from 'expo-localization';
import i18n, { changeLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';

import ar from './locales/ar.json';
import de from './locales/de.json';
import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import hi from './locales/hi.json';
import id from './locales/id.json';
import it from './locales/it.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';
import ptBR from './locales/pt-BR.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';

export const RESOURCES = {
  en,
  es,
  'pt-BR': ptBR,
  fr,
  de,
  it,
  ru,
  tr,
  id,
  ar,
  hi,
  ja,
  ko,
} as const;

export type Language = keyof typeof RESOURCES;
export const SUPPORTED = Object.keys(RESOURCES) as Language[];

/** Each language's own name, for the language picker. */
export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Español',
  'pt-BR': 'Português (Brasil)',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  ru: 'Русский',
  tr: 'Türkçe',
  id: 'Bahasa Indonesia',
  ar: 'العربية',
  hi: 'हिन्दी',
  ja: '日本語',
  ko: '한국어',
};

const RTL = new Set<string>(['ar']);

/** Maps a device locale to a supported language (Portuguese → pt-BR). */
export function matchLanguage(
  languageCode: string | null | undefined,
  regionCode?: string | null,
): Language {
  const code = (languageCode ?? 'en').toLowerCase();
  if (code === 'pt') return 'pt-BR';
  void regionCode;
  return (SUPPORTED as string[]).includes(code) ? (code as Language) : 'en';
}

function deviceLanguage(): Language {
  const l = getLocales()[0];
  return matchLanguage(l?.languageCode, l?.regionCode);
}

export function resolveLanguage(setting: 'system' | string): Language {
  if (setting !== 'system' && (SUPPORTED as string[]).includes(setting)) return setting as Language;
  return deviceLanguage();
}

/**
 * Switches the UI language. Returns true when the layout direction changed,
 * which takes effect after an app restart (React Native's I18nManager).
 */
export function applyLanguage(setting: 'system' | string): boolean {
  const lang = resolveLanguage(setting);
  void changeLanguage(lang);
  const rtl = RTL.has(lang);
  if (rtl !== I18nManager.isRTL) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
}

const resources = Object.fromEntries(
  Object.entries(RESOURCES).map(([k, v]) => [k, { translation: v }]),
);

// eslint-disable-next-line import/no-named-as-default-member -- i18next's documented instance API
void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
