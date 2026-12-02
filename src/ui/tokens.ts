// Design tokens shared by every screen. Light/dark UI colours live in
// `theme.ts` (`useUi()`); in-game theme colours (background, jar, accent)
// come from src/render/themes.ts.

/**
 * Brand colours that do not change between light and dark (the game board,
 * the tutorial hand and a few fixed accents use these directly).
 */
export const colors = {
  ink: '#3B2A1A',
  inkSoft: '#6B5744',
  paper: '#FFF7EC',
  card: '#FFFFFF',
  scrim: 'rgba(36, 24, 12, 0.62)',
  primary: '#E8590C',
  primaryInk: '#FFFFFF',
  /** The darker "lip" under the primary button face. */
  primaryLip: '#B8430A',
  secondary: '#FFFFFF',
  secondaryInk: '#C2410C',
  border: '#E6CDB1',
  danger: '#E11D48',
  dangerLip: '#A3123A',
  gold: '#F2B705',
  goldDeep: '#C98F00',
  goldLight: '#FFE08A',
  success: '#2F9E44',
  successLip: '#22783A',
};

export const radius = { s: 10, m: 16, l: 24, xl: 28, pill: 999 };
export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 };
/** Minimum touch target (dp). */
export const TOUCH = 44;

/** Font sizes of the one type scale. */
export const fontSizes = {
  micro: 10,
  caption: 12,
  footnote: 13,
  small: 14,
  callout: 15,
  body: 16,
  lead: 18,
  title: 22,
  heading: 28,
  display: 40,
  wordmark: 60,
} as const;

/**
 * Named text styles. `font: 'display'` on `Text` draws a style in the
 * display face (Grandstander); everything else uses the UI face (DM Sans).
 */
export const type = {
  display: { fontSize: fontSizes.display, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: fontSizes.title + 4, fontWeight: '800' as const },
  heading: { fontSize: 20, fontWeight: '700' as const },
  body: { fontSize: fontSizes.body, fontWeight: '500' as const },
  label: { fontSize: fontSizes.small, fontWeight: '600' as const },
  small: { fontSize: fontSizes.footnote, fontWeight: '500' as const },
  /** Screen header title (display face). */
  screenTitle: { fontSize: fontSizes.title, fontWeight: '700' as const },
  /** Card and section-hero titles (display face). */
  cardTitle: { fontSize: fontSizes.lead, fontWeight: '700' as const },
  /** Primary text of a list row. */
  rowTitle: { fontSize: fontSizes.callout, fontWeight: '600' as const },
  /** Secondary text under a row title. */
  rowHint: { fontSize: fontSizes.footnote, fontWeight: '400' as const, lineHeight: 18 },
  /** Uppercase header above a group of rows. */
  sectionLabel: {
    fontSize: fontSizes.caption,
    fontWeight: '700' as const,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  /** Uppercase tags and ribbons. */
  tag: {
    fontSize: fontSizes.micro,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
  },
  /** Big numbers (scores, streaks, balances). */
  stat: {
    fontSize: fontSizes.heading,
    fontWeight: '800' as const,
    fontVariant: ['tabular-nums' as const],
  },
};

/** Opacity steps for colours derived with `withAlpha`. */
export const alphas = {
  wash: 0.06,
  subtle: 0.1,
  tint: 0.16,
  hairline: 0.12,
  border: 0.4,
} as const;

/** Height of the pressable "lip" under chunky buttons and tiles. */
export const LIP = 4;

/** Heights of button faces (the lip is added below). */
export const controlHeights = { sm: 36, md: 44, lg: 56 } as const;

export const zIndex = { base: 0, hud: 10, overlay: 100, toast: 300 } as const;

/**
 * `#RRGGBB` with an alpha channel (`#RRGGBBAA`), for tints and hairlines
 * derived from theme colours. Other formats are returned unchanged.
 */
export const withAlpha = (hex: string, alpha: number): string => {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const byte = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return `${hex}${byte.toString(16).padStart(2, '0').toUpperCase()}`;
};

/** Fills the parent with logical (RTL-safe) edges. */
export const fill = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
} as const;
