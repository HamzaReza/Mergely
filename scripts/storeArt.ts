/// <reference types="node" />
// Shared drawing helpers for the store graphics: the feature graphic
// (generate-assets.ts), the Play screenshots (generate-screenshots.ts) and the
// promo video layers (promo/make-layers.ts).
//
// - Text is converted to outlines from the bundled brand fonts (Grandstander
//   ExtraBold, DM Sans) with opentype.js, because librsvg ignores @font-face;
//   the output never depends on installed fonts.
// - Fruits are the game's own art (src/render/fruitArt.ts) rendered with
//   CanvasKit into transparent PNG sprites, so they can be placed in SVG
//   layouts. Run under tsx with `--require ./scripts/preview/register.cjs`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Skia as SkiaApi } from '@shopify/react-native-skia';
import sharp from 'sharp';

import { CELL, CELL_CX, CELL_CY, FRUIT_R, drawFruit } from '../src/render/fruitArt';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const shim = require('./preview/skia-shim.cjs') as { ready: () => Promise<typeof SkiaApi> };

/** The subset of opentype.js this file uses (the package ships no types). */
interface OtPathCommand {
  type: 'M' | 'L' | 'Q' | 'C' | 'Z';
  x: number;
  y: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
interface OtGlyph {
  advanceWidth: number;
  getPath(x: number, y: number, size: number): { commands: OtPathCommand[] };
}
export interface OtFont {
  unitsPerEm: number;
  charToGlyph(char: string): OtGlyph;
  getKerningValue(left: OtGlyph, right: OtGlyph): number;
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const opentype = require('opentype.js') as { parse(buffer: ArrayBuffer): OtFont };

export const ROOT = join(__dirname, '..');

/** Brand colours (src/ui/tokens.ts and the light UI palette in src/ui/theme.ts). */
export const BRAND = {
  primary: '#E8590C',
  primaryBright: '#FF7A1F',
  primaryLip: '#B8430A',
  accentText: '#C2410C',
  paper: '#FFF7EC',
  paperAlt: '#FFE9D2',
  peach: '#FFD9B0',
  ink: '#3B2A1A',
  inkSoft: '#6B5744',
  gold: '#F2B705',
  goldLight: '#FFE08A',
  jarRim: '#C99A6B',
};

const FONTS_DIR = join(ROOT, 'node_modules', '@expo-google-fonts');

function loadFont(path: string): OtFont {
  const bytes = readFileSync(join(FONTS_DIR, path));
  return opentype.parse(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  );
}

export const fonts = {
  brand: loadFont('grandstander/800ExtraBold/Grandstander_800ExtraBold.ttf'),
  sans: loadFont('dm-sans/500Medium/DMSans_500Medium.ttf'),
  sansBold: loadFont('dm-sans/700Bold/DMSans_700Bold.ttf'),
  sansHeavy: loadFont('dm-sans/800ExtraBold/DMSans_800ExtraBold.ttf'),
};

export const fmt = (value: number): number => Number(value.toFixed(2));

/** SVG path data for an opentype.js path (its own `toPathData` can print NaN). */
function pathData(commands: OtPathCommand[]): string {
  return commands
    .map((c) => {
      if (c.type === 'Z') return 'Z';
      if (c.type === 'Q') return `Q${fmt(c.x1)} ${fmt(c.y1)} ${fmt(c.x)} ${fmt(c.y)}`;
      if (c.type === 'C') {
        return `C${fmt(c.x1)} ${fmt(c.y1)} ${fmt(c.x2)} ${fmt(c.y2)} ${fmt(c.x)} ${fmt(c.y)}`;
      }
      return `${c.type}${fmt(c.x)} ${fmt(c.y)}`;
    })
    .join('');
}

/** Per-character glyphs: plain Latin needs no shaping (and DM Sans' GSUB trips opentype.js). */
const glyphsOf = (font: OtFont, text: string): OtGlyph[] =>
  [...text].map((char) => font.charToGlyph(char));

/** Advance width of `text` at `size`, with kerning and optional `tracking` px between glyphs. */
export function measure(font: OtFont, text: string, size: number, tracking = 0): number {
  const glyphs = glyphsOf(font, text);
  const unit = size / font.unitsPerEm;
  return glyphs.reduce((width, glyph, index) => {
    const next = glyphs[index + 1];
    return (
      width +
      glyph.advanceWidth * unit +
      (next ? font.getKerningValue(glyph, next) * unit + tracking : 0)
    );
  }, 0);
}

/** Glyph outlines for `text` starting at (x, baseline). */
export function textPath(
  font: OtFont,
  text: string,
  x: number,
  baseline: number,
  size: number,
  tracking = 0,
): string {
  const glyphs = glyphsOf(font, text);
  const unit = size / font.unitsPerEm;
  let pen = x;
  return glyphs
    .map((glyph, index) => {
      const d = pathData(glyph.getPath(pen, baseline, size).commands);
      const next = glyphs[index + 1];
      pen += glyph.advanceWidth * unit + (next ? font.getKerningValue(glyph, next) * unit : 0);
      if (next) pen += tracking;
      return d;
    })
    .join(' ');
}

export interface Line {
  plain: string;
  accent: string;
  width: number;
  left: number;
}

/** A line centred on `cx` with `*accent*` runs, split into plain and accent outlines. */
export function centredLine(
  font: OtFont,
  line: string,
  cx: number,
  baseline: number,
  size: number,
): Line {
  const runs = line.split('*').map((text, index) => ({ text, accent: index % 2 === 1 }));
  const total = measure(font, runs.map((run) => run.text).join(''), size);
  let x = cx - total / 2;
  const plain: string[] = [];
  const accent: string[] = [];
  for (const run of runs) {
    if (run.text.length === 0) continue;
    (run.accent ? accent : plain).push(textPath(font, run.text, x, baseline, size));
    x += measure(font, run.text, size);
  }
  return { plain: plain.join(' '), accent: accent.join(' '), width: total, left: cx - total / 2 };
}

/** Four-point sparkle centred at (x, y). */
export function sparkle(x: number, y: number, r: number, color: string, opacity = 1): string {
  const k = r * 0.22;
  const p = (px: number, py: number) => `${fmt(px)} ${fmt(py)}`;
  return `<path d="M${p(x, y - r)} Q${p(x + k, y - k)} ${p(x + r, y)} Q${p(x + k, y + k)} ${p(x, y + r)} Q${p(x - k, y + k)} ${p(x - r, y)} Q${p(x - k, y - k)} ${p(x, y - r)} Z" fill="${color}" fill-opacity="${opacity}"/>`;
}

/** Deterministic pseudo-random numbers (mulberry32), so every run writes the same images. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The in-app wordmark look: orange letters on a darker orange lip (Home's
 * "Mergely"), with a soft drop shadow. Needs the `wordFill` gradient and the
 * `softShadow` filter from `brandDefs`.
 */
export function wordmark(
  text: string,
  cx: number,
  baseline: number,
  size: number,
): { svg: string; width: number; left: number } {
  const width = measure(fonts.brand, text, size);
  const left = cx - width / 2;
  const d = textPath(fonts.brand, text, left, baseline, size);
  const lip = size * 0.06;
  const svg = `
    <g filter="url(#softShadow)" opacity="0.5"><path d="${d}" fill="${BRAND.primaryLip}" transform="translate(0 ${fmt(lip * 2.2)})"/></g>
    <path d="${d}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${fmt(size * 0.1)}" stroke-linejoin="round" transform="translate(0 ${fmt(lip)})"/>
    <path d="${d}" fill="${BRAND.primaryLip}" stroke="${BRAND.primaryLip}" stroke-width="${fmt(size * 0.02)}" stroke-linejoin="round" transform="translate(0 ${fmt(lip)})"/>
    <path d="${d}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="${fmt(size * 0.1)}" stroke-linejoin="round"/>
    <path d="${d}" fill="url(#wordFill)"/>`;
  return { svg, width, left };
}

/** Gradients and filters shared by the store layouts. */
export const brandDefs = `
  <linearGradient id="wordFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FF8A2E"/>
    <stop offset="1" stop-color="${BRAND.primary}"/>
  </linearGradient>
  <linearGradient id="accentFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FF7A1F"/>
    <stop offset="1" stop-color="#D9480F"/>
  </linearGradient>
  <linearGradient id="pillFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFD54A"/>
    <stop offset="1" stop-color="${BRAND.gold}"/>
  </linearGradient>
  <linearGradient id="orangePill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FF7A1F"/>
    <stop offset="1" stop-color="${BRAND.primary}"/>
  </linearGradient>
  <filter id="softShadow" x="-20%" y="-30%" width="140%" height="170%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="cardShadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="28"/></filter>`;

/** Lazily started CanvasKit. */
let skia: Promise<typeof SkiaApi> | null = null;
export const getSkia = (): Promise<typeof SkiaApi> => (skia ??= shim.ready());

export interface Sprite {
  png: Buffer;
  size: number;
  /** Body centre inside the sprite. */
  cx: number;
  cy: number;
}

/**
 * One fruit with its face as a transparent PNG, body radius `r` px. The sprite
 * uses the atlas cell proportions, so stems and leaves are never clipped.
 */
export async function fruitSprite(tier: number, r: number, face = true): Promise<Sprite> {
  const S = await getSkia();
  /**
   * Drawn at twice the atlas size and scaled down, like the game's atlas: some
   * details (strawberry seeds, outlines) have fixed sizes tuned for that scale.
   */
  const master = CELL * 2;
  const surface = S.Surface.Make(master, master);
  if (!surface) throw new Error('no surface');
  const c = surface.getCanvas();
  c.clear(S.Color('transparent'));
  c.scale(2, 2);
  drawFruit(S, c, tier, CELL_CX, CELL_CY, FRUIT_R, { blink: false, symbol: false, face });
  const scale = r / FRUIT_R;
  const size = Math.max(2, Math.round(CELL * scale));
  const png = await sharp(Buffer.from(surface.makeImageSnapshot().encodeToBytes()))
    .resize(size, size, { kernel: 'lanczos3' })
    .png()
    .toBuffer();
  return { png, size, cx: (CELL_CX * size) / CELL, cy: (CELL_CY * size) / CELL };
}

/** An SVG <image> placing a sprite with its body centre at (x, y), optionally rotated. */
export function spriteImage(s: Sprite, x: number, y: number, rotate = 0, opacity = 1): string {
  const left = fmt(x - s.cx);
  const top = fmt(y - s.cy);
  const transform = rotate ? ` transform="rotate(${rotate} ${fmt(x)} ${fmt(y)})"` : '';
  const op = opacity < 1 ? ` opacity="${opacity}"` : '';
  return `<image x="${left}" y="${top}" width="${s.size}" height="${s.size}"${transform}${op} href="data:image/png;base64,${s.png.toString('base64')}"/>`;
}

/** Centre of a circle of radius `r` resting on circles `a` and `b` (the upper solution). */
export function restOn(
  a: { x: number; y: number; r: number },
  b: { x: number; y: number; r: number },
  r: number,
): { x: number; y: number; r: number } {
  const ra = a.r + r;
  const rb = b.r + r;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const l = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - l * l));
  const mx = a.x + (dx * l) / d;
  const my = a.y + (dy * l) / d;
  /** Of the two intersections, the one with the smaller y (higher on screen). */
  const p1 = { x: mx + (dy * h) / d, y: my - (dx * h) / d };
  const p2 = { x: mx - (dy * h) / d, y: my + (dx * h) / d };
  const p = p1.y < p2.y ? p1 : p2;
  return { x: p.x, y: p.y, r };
}
