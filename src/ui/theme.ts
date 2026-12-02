/**
 * Light and dark UI palettes for the menus, overlays and sheets. The app
 * follows the system appearance (`userInterfaceStyle: automatic`); the game
 * board keeps its own in-game theme (src/render/themes.ts).
 *
 * Components read the palette with `useUi()` and derive tints, hairlines and
 * shadows from it with `surfaceColors` and `shadow`, so every card, list and
 * control shares the same strengths.
 */
import { useColorScheme, type ViewStyle } from 'react-native';

import { useReducedMotionSetting } from '@/utils/motion';

import { alphas, colors, withAlpha } from './tokens';

export interface ThemeUi {
  dark: boolean;
  /** Screen background. */
  background: string;
  /** Warmer wash for heroes and the bottom of screens. */
  backgroundAlt: string;
  /** Cards, rows and dialogs. */
  surface: string;
  /** Recessed areas: progress tracks, disabled buttons, locked cells. */
  sunken: string;
  /** The lip under raised white surfaces (secondary buttons, tiles). */
  surfaceLip: string;
  text: string;
  textMuted: string;
  /** Brand orange: button fills, switches, selected states. */
  accent: string;
  /** Brand orange for text and icons on the background (AA in both modes). */
  accentText: string;
  accentLip: string;
  onAccent: string;
  /** Tinted fill behind accent icons. */
  accentSoft: string;
  gold: string;
  goldText: string;
  success: string;
  danger: string;
  dangerLip: string;
  /** Colour of soft drop shadows. */
  shadow: string;
  backdrop: string;
}

export const LIGHT_UI: ThemeUi = {
  dark: false,
  background: colors.paper,
  backgroundAlt: '#FFE9D2',
  surface: '#FFFFFF',
  sunken: '#F6E6D3',
  surfaceLip: '#EBD5BD',
  text: colors.ink,
  textMuted: colors.inkSoft,
  accent: colors.primary,
  accentText: '#C2410C',
  accentLip: colors.primaryLip,
  onAccent: '#FFFFFF',
  accentSoft: '#FFE6D5',
  gold: colors.gold,
  goldText: '#9A6B00',
  success: colors.success,
  danger: colors.danger,
  dangerLip: colors.dangerLip,
  shadow: '#8A4B14',
  backdrop: colors.scrim,
};

export const DARK_UI: ThemeUi = {
  dark: true,
  background: '#1B130D',
  backgroundAlt: '#271A10',
  surface: '#2B1F16',
  sunken: '#20170F',
  surfaceLip: '#120C07',
  text: '#FFF1E2',
  textMuted: '#C9B39B',
  accent: colors.primary,
  accentText: '#FF9454',
  accentLip: '#8F3306',
  onAccent: '#FFFFFF',
  accentSoft: '#47250F',
  gold: '#F5C02E',
  goldText: '#F5C02E',
  success: '#51C26A',
  danger: '#F43F5E',
  dangerLip: '#9F1239',
  shadow: '#000000',
  backdrop: 'rgba(8, 5, 2, 0.7)',
};

/** The UI palette for the current system appearance. */
export function useUi(): ThemeUi {
  return useColorScheme() === 'dark' ? DARK_UI : LIGHT_UI;
}

/** The in-app reduced-motion setting combined with the system one. */
export const useReducedMotionPref = useReducedMotionSetting;

/** Colours derived from a palette, shared by cards, lists and controls. */
export const surfaceColors = (ui: ThemeUi) => ({
  card: ui.surface,
  /** Separators and card outlines. */
  hairline: withAlpha(ui.text, alphas.hairline - (ui.dark ? 0.02 : 0.04)),
  /** Row pressed state. */
  pressed: withAlpha(ui.text, alphas.wash),
  /** Switch-off track and segmented-control track. */
  track: withAlpha(ui.textMuted, ui.dark ? 0.3 : 0.22),
  accentTint: withAlpha(ui.accent, alphas.tint),
  accentWash: withAlpha(ui.accent, alphas.wash),
  accentBorder: withAlpha(ui.accent, alphas.border),
});

/**
 * Soft drop shadow (real elevation instead of flat borders). `level` 1 is a
 * resting card, 2 a raised feature card, 3 something floating (dialogs).
 */
export function shadow(ui: ThemeUi, level: 1 | 2 | 3 = 1): ViewStyle {
  const strength = ui.dark ? [0.35, 0.45, 0.55] : [0.1, 0.14, 0.2];
  const blur = [10, 18, 28][level - 1];
  const y = [3, 6, 12][level - 1];
  return {
    boxShadow: `0px ${y}px ${blur}px ${withAlpha(ui.shadow, strength[level - 1])}`,
  };
}
