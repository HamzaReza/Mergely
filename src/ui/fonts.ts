/**
 * The app's typefaces and how text picks them: DM Sans for UI and body text,
 * Grandstander for display text (headings, buttons, big numbers).
 *
 * Android does not synthesize weights for a custom family, so every weight is
 * its own family (`DMSans_700Bold`, …) and the style's `fontWeight` picks it.
 * Text components never set a family themselves: the shared `Text`
 * (`@/ui/Text`) resolves it at render, which keeps every StyleSheet unchanged
 * and lets the choice follow the language at runtime.
 *
 * Both faces cover Latin only. Languages written in other scripts (Arabic,
 * Cyrillic, Devanagari, CJK) keep the system font so a line never mixes
 * typefaces. The "Mergely" wordmark is Latin in every language and always
 * uses the display face (`brandFont.ts`).
 *
 * The fonts load at runtime with expo-font (no config plugin, so no native
 * rebuild is needed); a missing, failed or slow load never blocks the app.
 */
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { Grandstander_600SemiBold } from '@expo-google-fonts/grandstander/600SemiBold';
import { Grandstander_700Bold } from '@expo-google-fonts/grandstander/700Bold';
import { Grandstander_800ExtraBold } from '@expo-google-fonts/grandstander/800ExtraBold';
import * as Font from 'expo-font';
import { useSyncExternalStore } from 'react';
import type { TextStyle } from 'react-native';

import { logger } from '@/utils/logger';

/** The weights the design system uses. */
export type UiWeight = '400' | '500' | '600' | '700' | '800';

/** Which face a text draws with. */
export type FontRole = 'ui' | 'display';

/** One registered UI family per weight. */
export const UI_FONT_FAMILIES: Readonly<Record<UiWeight, string>> = {
  '400': 'DMSans_400Regular',
  '500': 'DMSans_500Medium',
  '600': 'DMSans_600SemiBold',
  '700': 'DMSans_700Bold',
  '800': 'DMSans_800ExtraBold',
};

/** Display families; lighter weights draw with the SemiBold cut. */
export const DISPLAY_FONT_FAMILIES: Readonly<Record<UiWeight, string>> = {
  '400': 'Grandstander_600SemiBold',
  '500': 'Grandstander_600SemiBold',
  '600': 'Grandstander_600SemiBold',
  '700': 'Grandstander_700Bold',
  '800': 'Grandstander_800ExtraBold',
};

/** The font assets `loadAppFonts` registers, keyed by family. */
export const FONT_SOURCES: Readonly<Record<string, Font.FontSource>> = {
  [UI_FONT_FAMILIES['400']]: DMSans_400Regular,
  [UI_FONT_FAMILIES['500']]: DMSans_500Medium,
  [UI_FONT_FAMILIES['600']]: DMSans_600SemiBold,
  [UI_FONT_FAMILIES['700']]: DMSans_700Bold,
  [UI_FONT_FAMILIES['800']]: DMSans_800ExtraBold,
  Grandstander_600SemiBold,
  Grandstander_700Bold,
  Grandstander_800ExtraBold,
};

/** Languages whose script the faces cover; every other language keeps the system font. */
const LATIN_LANGUAGES: ReadonlySet<string> = new Set([
  'en',
  'es',
  'pt',
  'fr',
  'de',
  'it',
  'tr',
  'id',
]);

/** True when `language` (a tag such as `pt-BR`) is written in a script the faces cover. */
export const usesUiFont = (language: string): boolean =>
  LATIN_LANGUAGES.has(language.toLowerCase().split('-')[0] ?? '');

/**
 * Normalizes a `fontWeight` to one of the design-system weights: numbers
 * round to the nearest provided weight, `bold` is 700 and anything else 400.
 */
export const normalizeWeight = (weight: TextStyle['fontWeight']): UiWeight => {
  if (weight === 'bold') return '700';
  const value = typeof weight === 'number' ? weight : Number(weight);
  if (!Number.isFinite(value)) return '400';
  if (value >= 750) return '800';
  if (value >= 650) return '700';
  if (value >= 550) return '600';
  if (value >= 450) return '500';
  return '400';
};

/** The family for a `fontWeight` in a face. */
export const fontFamilyFor = (weight: TextStyle['fontWeight'], role: FontRole = 'ui'): string =>
  (role === 'display' ? DISPLAY_FONT_FAMILIES : UI_FONT_FAMILIES)[normalizeWeight(weight)];

// ---------------------------------------------------------------------------
// Which font the UI draws with right now (reactive)
// ---------------------------------------------------------------------------

let fontsLoaded = false;
let language = 'en';
const listeners = new Set<() => void>();

const emit = (): void => {
  for (const listener of listeners) listener();
};

/** True once the font files are registered (the wordmark uses them in every language). */
export const appFontsLoaded = (): boolean => fontsLoaded;

/** True when text should draw with the custom faces: loaded and a Latin-script language. */
export const uiFontActive = (): boolean => fontsLoaded && usesUiFont(language);

/** Tells the font switch the resolved UI language (call on every language change). */
export const setUiFontLanguage = (next: string): void => {
  if (next === language) return;
  const before = uiFontActive();
  language = next;
  if (uiFontActive() !== before) emit();
};

/** Marks the faces as available (`loadAppFonts` does this; tests can too). */
export const setAppFontsLoaded = (loaded: boolean): void => {
  if (loaded === fontsLoaded) return;
  fontsLoaded = loaded;
  emit();
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Re-renders when the UI switches between the custom faces and the system font. */
export const useUiFontActive = (): boolean => useSyncExternalStore(subscribe, uiFontActive);

/** Re-renders when the font files finish loading. */
export const useAppFontsLoaded = (): boolean => useSyncExternalStore(subscribe, appFontsLoaded);

/**
 * The family-resolved version of a flattened text style: the face's family
 * for its weight (the weight itself is dropped, the family carries it) when
 * the custom fonts are active and the style does not set its own family; the
 * style unchanged otherwise.
 */
export const withUiFont = (
  style: TextStyle | undefined,
  active: boolean,
  role: FontRole = 'ui',
): TextStyle | undefined => {
  if (!active || style?.fontFamily !== undefined) return style;
  const { fontWeight, ...rest } = style ?? {};
  return { ...rest, fontFamily: fontFamilyFor(fontWeight, role) };
};

/** Startup waits at most this long for the fonts before showing the app with the system font. */
export const APP_FONTS_TIMEOUT_MS = 1500;

/**
 * Registers every face. Resolves to whether they are available; never rejects
 * and never takes longer than `timeoutMs` (a late load still switches the UI
 * over when it lands).
 */
export const loadAppFonts = async (timeoutMs: number = APP_FONTS_TIMEOUT_MS): Promise<boolean> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const load = Font.loadAsync({ ...FONT_SOURCES })
    .then(() => {
      setAppFontsLoaded(true);
      return true;
    })
    .catch((error: unknown) => {
      logger.warn('App fonts failed to load; using the system font', error);
      return false;
    });
  try {
    return await Promise.race([load, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
};
