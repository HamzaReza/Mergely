// Design tokens shared by every screen. Theme-specific colours (background,
// jar, accent) come from src/render/themes.ts.

export const colors = {
  ink: '#3B2A1A',
  inkSoft: '#6B5744',
  paper: '#FFF7EC',
  card: '#FFFFFF',
  scrim: 'rgba(36, 24, 12, 0.62)',
  primary: '#E8590C',
  primaryInk: '#FFFFFF',
  secondary: '#FFFFFF',
  secondaryInk: '#C2410C',
  border: '#E6CDB1',
  danger: '#E11D48',
  gold: '#F2B705',
  success: '#2F9E44',
};

export const radius = { s: 10, m: 16, l: 24, pill: 999 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
/** Minimum touch target (dp). */
export const TOUCH = 44;

export const type = {
  display: { fontSize: 40, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 26, fontWeight: '800' as const },
  heading: { fontSize: 20, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '500' as const },
  label: { fontSize: 14, fontWeight: '600' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
};
