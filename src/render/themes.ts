// Visual themes. Phase 1 ships Classic; the theme shop (Phase 2) adds the rest
// with the same shape.

export interface Theme {
  id: string;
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
}

export const CLASSIC: Theme = {
  id: 'classic',
  background: ['#FFF4E3', '#FFE2C2'],
  jarGlass: 'rgba(255, 255, 255, 0.42)',
  jarRim: '#C99A6B',
  jarShadow: 'rgba(120, 70, 20, 0.18)',
  dangerLine: '#E0A47A',
  dangerFlash: '#E11D48',
  accent: '#E8590C',
  hueShift: 0,
  faces: true,
};

export const THEMES: Record<string, Theme> = { classic: CLASSIC };

export function getTheme(id: string): Theme {
  return THEMES[id] ?? CLASSIC;
}
