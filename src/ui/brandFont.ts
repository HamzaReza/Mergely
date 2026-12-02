/**
 * The "Mergely" wordmark style. The wordmark is Latin in every language, so
 * it uses the display face (Grandstander ExtraBold) whenever the font files
 * are loaded (see `fonts.ts`), even where the rest of the UI keeps the system
 * font. Until then it falls back to the system font in heavy.
 */
import type { TextStyle } from 'react-native';

import { DISPLAY_FONT_FAMILIES, useAppFontsLoaded } from './fonts';

export const BRAND_FAMILY = DISPLAY_FONT_FAMILIES['800'];

/** Text style for the wordmark: the brand face when loaded, else the system font. */
export const brandTitleFont = (loaded: boolean): TextStyle =>
  loaded
    ? { fontFamily: BRAND_FAMILY, letterSpacing: 0.5 }
    : { fontWeight: '900', letterSpacing: -1 };

/** The wordmark style, re-rendering once the fonts load. */
export const useBrandTitleFont = (): TextStyle => brandTitleFont(useAppFontsLoaded());
