// Visual themes. Each changes the background, jar, accent and (optionally) a
// hue rotation applied once to the fruit atlas, and can hide the faces.

import { ECONOMY } from '@/config/economy';

export type ThemeSource = 'free' | 'coins' | 'starter' | 'vip';

export interface Theme {
  id: string;
  source: ThemeSource;
  /** Background gradient, top to bottom. */
  background: [string, string];
  jarGlass: string;
  jarRim: string;
  jarShadow: string;
  dangerLine: string;
  dangerFlash: string;
  accent: string;
  /** Hue rotation applied once to the fruit atlas, in degrees. */
  hueShift: number;
  faces: boolean;
  /** Dark backgrounds need light HUD text. */
  dark: boolean;
}

const base = {
  jarGlass: 'rgba(255, 255, 255, 0.42)',
  jarShadow: 'rgba(120, 70, 20, 0.18)',
  dangerFlash: '#E11D48',
  hueShift: 0,
  faces: true,
  dark: false,
};

export const THEME_LIST: Theme[] = [
  {
    ...base,
    id: 'classic',
    source: 'free',
    background: ['#FFF4E3', '#FFE2C2'],
    jarRim: '#C99A6B',
    dangerLine: '#E0A47A',
    accent: '#E8590C',
  },
  {
    ...base,
    id: 'candy',
    source: 'coins',
    background: ['#FFEAF4', '#FFD1E6'],
    jarRim: '#E07BAA',
    dangerLine: '#E58FB5',
    accent: '#D6336C',
    hueShift: 8,
  },
  {
    ...base,
    id: 'ocean',
    source: 'coins',
    background: ['#E3F6FF', '#BFE6F7'],
    jarRim: '#4C8DB5',
    jarShadow: 'rgba(20, 60, 100, 0.2)',
    dangerLine: '#7FB3D5',
    accent: '#1971C2',
  },
  {
    ...base,
    id: 'midnight',
    source: 'coins',
    background: ['#232946', '#121629'],
    jarGlass: 'rgba(180, 190, 255, 0.12)',
    jarRim: '#8C93D9',
    jarShadow: 'rgba(0, 0, 0, 0.35)',
    dangerLine: '#9AA0E8',
    accent: '#7C83FD',
    dark: true,
  },
  {
    ...base,
    id: 'sunset',
    source: 'coins',
    background: ['#FFE0C7', '#FFB4A2'],
    jarRim: '#D9734E',
    dangerLine: '#E59A7F',
    accent: '#E8590C',
    hueShift: -6,
  },
  {
    ...base,
    id: 'mint',
    source: 'coins',
    background: ['#E6FAF2', '#C3F0DD'],
    jarRim: '#4FB38A',
    jarShadow: 'rgba(20, 90, 60, 0.18)',
    dangerLine: '#86CFAE',
    accent: '#0CA678',
    faces: false,
  },
  {
    ...base,
    id: 'aurora',
    source: 'starter',
    background: ['#1B2A41', '#3A1C4A'],
    jarGlass: 'rgba(170, 255, 230, 0.12)',
    jarRim: '#6EE7C5',
    jarShadow: 'rgba(0, 0, 0, 0.35)',
    dangerLine: '#9EF0D8',
    accent: '#38D9A9',
    hueShift: 18,
    dark: true,
  },
  {
    ...base,
    id: 'gold',
    source: 'vip',
    background: ['#FFF8E1', '#F7E3A8'],
    jarRim: '#C9A227',
    jarShadow: 'rgba(120, 90, 0, 0.22)',
    dangerLine: '#D8B65A',
    accent: '#B08900',
  },
];

export const CLASSIC = THEME_LIST[0];
export const THEMES: Record<string, Theme> = Object.fromEntries(THEME_LIST.map((t) => [t.id, t]));

export function getTheme(id: string): Theme {
  return THEMES[id] ?? CLASSIC;
}

export function themePrice(id: string): number | null {
  return ECONOMY.themePrices[id] ?? null;
}

interface Owned {
  ownedThemes: string[];
  entitlements: { vip: boolean };
  coins: number;
}

export function canUseTheme(s: Owned, id: string): boolean {
  return s.ownedThemes.includes(id) || (id === 'gold' && s.entitlements.vip);
}

export type UnlockCheck = 'ok' | 'owned' | 'not-enough-coins' | 'not-for-sale';

/** The unlock function validates eligibility itself (hiding a button is not enough). */
export function checkThemeUnlock(s: Owned, id: string): UnlockCheck {
  const t = THEMES[id];
  if (!t) return 'not-for-sale';
  if (canUseTheme(s, id)) return 'owned';
  const price = themePrice(id);
  if (t.source !== 'coins' || price === null) return 'not-for-sale';
  return s.coins >= price ? 'ok' : 'not-enough-coins';
}

/** W3C hueRotate colour matrix (4x5, row-major) for `deg` degrees. */
export function hueMatrix(deg: number): number[] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    0.213 + c * 0.787 - s * 0.213,
    0.715 - c * 0.715 - s * 0.715,
    0.072 - c * 0.072 + s * 0.928,
    0,
    0,
    0.213 - c * 0.213 + s * 0.143,
    0.715 + c * 0.285 + s * 0.14,
    0.072 - c * 0.072 - s * 0.283,
    0,
    0,
    0.213 - c * 0.213 - s * 0.787,
    0.715 - c * 0.715 + s * 0.715,
    0.072 + c * 0.928 + s * 0.072,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
  ];
}
