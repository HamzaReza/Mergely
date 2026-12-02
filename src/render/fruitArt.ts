// Procedural fruit art, drawn once into a sprite sheet (see Atlas.ts).
// Takes the Skia API as a parameter and imports nothing from React Native, so
// the same code renders on the phone and in Node through CanvasKit
// (scripts/preview-fruits.ts) for reviewing the art.

import type {
  Skia as SkiaApi,
  SkCanvas,
  SkImage,
  SkPaint,
  SkPath,
} from '@shopify/react-native-skia';

/** Numeric Skia enum values (same as the package's enums). */
const TILE_CLAMP = 0;
const STYLE_FILL = 0;
const STYLE_STROKE = 1;
const CAP_ROUND = 1;
const JOIN_ROUND = 1;
const CLIP_INTERSECT = 1;

/** One sprite cell, in pixels. */
export const CELL = 192;
/** Radius of the fruit body inside a cell; the physics circle maps to this. */
export const FRUIT_R = 66;
/** Body centre inside a cell (lower than centre: stems and leaves stick up). */
export const CELL_CX = 96;
export const CELL_CY = 114;
export const ATLAS_COLS = 11;
/** Rows: normal, blinking, colour-blind symbol, symbol + blinking. */
export const ATLAS_ROWS = 4;

export function spriteRow(blink: boolean, symbol: boolean): number {
  'worklet';
  return (symbol ? 2 : 0) + (blink ? 1 : 0);
}

interface FruitStyle {
  base: string;
  light: string;
  dark: string;
}

/** Original palette per tier: blueberry, cherry, strawberry, lemon, orange,
 *  apple, peach, pineapple, melon, pumpkin, watermelon. */
export const FRUIT_STYLES: FruitStyle[] = [
  { base: '#5468E8', light: '#9AA8FF', dark: '#2C379A' },
  { base: '#E0314B', light: '#FF7C8E', dark: '#931127' },
  { base: '#F2546A', light: '#FF98A6', dark: '#B32139' },
  { base: '#F7CF3E', light: '#FFF2A1', dark: '#C99A0B' },
  { base: '#F7931E', light: '#FFC56E', dark: '#BF5E07' },
  { base: '#8CC63F', light: '#CDEE86', dark: '#4C861B' },
  { base: '#FFAA86', light: '#FFDCC8', dark: '#E26F52' },
  { base: '#F2B731', light: '#FFE38A', dark: '#B07A0C' },
  { base: '#B6D66A', light: '#E6F7AE', dark: '#789D36' },
  { base: '#FB8A22', light: '#FFC680', dark: '#B9500A' },
  { base: '#3E9F4C', light: '#86D690', dark: '#1B6328' },
];

const LEAF = '#4CAF50';
const LEAF_DARK = '#2E7D32';
const STEM = '#7A5230';
const FACE_INK = '#2B1D14';

type Api = typeof SkiaApi;

function fill(S: Api, color: string, alpha = 1): SkPaint {
  const p = S.Paint();
  p.setAntiAlias(true);
  p.setStyle(STYLE_FILL);
  p.setColor(S.Color(color));
  if (alpha < 1) p.setAlphaf(alpha);
  return p;
}

function stroke(S: Api, color: string, width: number, alpha = 1): SkPaint {
  const p = fill(S, color, alpha);
  p.setStyle(STYLE_STROKE);
  p.setStrokeWidth(width);
  p.setStrokeCap(CAP_ROUND);
  p.setStrokeJoin(JOIN_ROUND);
  return p;
}

function circlePath(S: Api, cx: number, cy: number, r: number): SkPath {
  return S.PathBuilder.Make().addCircle(cx, cy, r).detach();
}

function leaf(S: Api, c: SkCanvas, x: number, y: number, len: number, angle: number): void {
  // A leaf pointing along `angle` (radians), with a centre vein.
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tip = { x: x + cos * len, y: y + sin * len };
  const nx = -sin * len * 0.38;
  const ny = cos * len * 0.38;
  const mx = x + cos * len * 0.5;
  const my = y + sin * len * 0.5;
  const path = S.PathBuilder.Make();
  path.moveTo(x, y);
  path.quadTo(mx + nx, my + ny, tip.x, tip.y);
  path.quadTo(mx - nx, my - ny, x, y);
  path.close();
  c.drawPath(path.build(), fill(S, LEAF));
  c.drawPath(path.build(), stroke(S, LEAF_DARK, 2.5));
  const vein = S.PathBuilder.Make();
  vein.moveTo(x + cos * len * 0.12, y + sin * len * 0.12);
  vein.lineTo(x + cos * len * 0.8, y + sin * len * 0.8);
  c.drawPath(vein.build(), stroke(S, LEAF_DARK, 2, 0.7));
}

function stem(S: Api, c: SkCanvas, x: number, y: number, h: number, bend: number, width = 6): void {
  const path = S.PathBuilder.Make();
  path.moveTo(x, y);
  path.quadTo(x + bend * 0.2, y - h * 0.6, x + bend, y - h);
  c.drawPath(path.build(), stroke(S, STEM, width));
}

function star(
  S: Api,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
): SkPath {
  const path = S.PathBuilder.Make();
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (k * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.close();
  return path.detach();
}

/** Surface details drawn inside the body (clipped to the circle). */
function drawPattern(S: Api, c: SkCanvas, tier: number, cx: number, cy: number, R: number): void {
  const st = FRUIT_STYLES[tier];
  switch (tier) {
    case 2: {
      // Strawberry seeds.
      const seed = fill(S, '#FFE07A');
      for (let row = -2; row <= 2; row++) {
        for (let col = -3; col <= 3; col++) {
          const x = cx + col * R * 0.27 + (row % 2 === 0 ? 0 : R * 0.135);
          const y = cy + row * R * 0.27 + R * 0.08;
          if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > R * R * 0.72) continue;
          c.drawOval(S.XYWHRect(x - 3, y - 5, 6, 10), seed);
        }
      }
      break;
    }
    case 3:
    case 4: {
      // Citrus pores.
      const pore = fill(S, st.dark, 0.18);
      for (let k = 0; k < 26; k++) {
        const a = k * 2.399;
        const rr = R * 0.9 * Math.sqrt((k + 0.5) / 26);
        c.drawCircle(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.6, pore);
      }
      break;
    }
    case 7: {
      // Pineapple diamond crosshatch.
      const line = stroke(S, st.dark, 3, 0.5);
      for (let k = -4; k <= 4; k++) {
        const off = k * R * 0.36;
        const a = S.PathBuilder.Make();
        a.moveTo(cx + off - R, cy - R);
        a.lineTo(cx + off + R, cy + R);
        c.drawPath(a.build(), line);
        const b = S.PathBuilder.Make();
        b.moveTo(cx + off + R, cy - R);
        b.lineTo(cx + off - R, cy + R);
        c.drawPath(b.build(), line);
      }
      break;
    }
    case 8: {
      // Melon netting.
      const net = stroke(S, '#F4FBD8', 2.5, 0.75);
      for (let k = -3; k <= 3; k++) {
        const v = S.PathBuilder.Make();
        v.moveTo(cx + k * R * 0.32, cy - R);
        v.cubicTo(
          cx + k * R * 0.32 + 14,
          cy - R * 0.3,
          cx + k * R * 0.32 - 14,
          cy + R * 0.3,
          cx + k * R * 0.32,
          cy + R,
        );
        c.drawPath(v.build(), net);
        const h = S.PathBuilder.Make();
        h.moveTo(cx - R, cy + k * R * 0.32);
        h.cubicTo(
          cx - R * 0.3,
          cy + k * R * 0.32 - 12,
          cx + R * 0.3,
          cy + k * R * 0.32 + 12,
          cx + R,
          cy + k * R * 0.32,
        );
        c.drawPath(h.build(), net);
      }
      break;
    }
    case 9: {
      // Pumpkin ribs.
      const rib = stroke(S, st.dark, 4, 0.55);
      for (const k of [-0.62, -0.3, 0.3, 0.62]) {
        c.drawOval(S.XYWHRect(cx + k * R - R * 0.28, cy - R * 1.02, R * 0.56, R * 2.04), rib);
      }
      break;
    }
    case 10: {
      // Watermelon stripes.
      const dark = fill(S, '#185C24', 0.85);
      for (const k of [-0.75, -0.25, 0.25, 0.75]) {
        const p = S.PathBuilder.Make();
        const x = cx + k * R;
        p.moveTo(x, cy - R * 1.1);
        for (let s = 0; s <= 8; s++) {
          const y = cy - R * 1.1 + (s * R * 2.2) / 8;
          p.lineTo(x + (s % 2 === 0 ? -9 : 9), y);
        }
        for (let s = 8; s >= 0; s--) {
          const y = cy - R * 1.1 + (s * R * 2.2) / 8;
          p.lineTo(x + 14 + (s % 2 === 0 ? -9 : 9), y);
        }
        p.close();
        c.drawPath(p.build(), dark);
      }
      break;
    }
    case 6: {
      // Peach crease and blush.
      const blush = S.Paint();
      blush.setAntiAlias(true);
      blush.setShader(
        S.Shader.MakeRadialGradient(
          S.Point(cx + R * 0.35, cy + R * 0.25),
          R * 0.9,
          [S.Color('rgba(240,90,90,0.45)'), S.Color('rgba(240,90,90,0)')],
          null,
          TILE_CLAMP,
        ),
      );
      c.drawCircle(cx, cy, R, blush);
      const crease = S.PathBuilder.Make();
      crease.moveTo(cx - R * 0.05, cy - R * 0.95);
      crease.quadTo(cx - R * 0.42, cy - R * 0.1, cx - R * 0.12, cy + R * 0.85);
      c.drawPath(crease.build(), stroke(S, st.dark, 4, 0.55));
      break;
    }
    default:
      break;
  }
}

/** Stems, leaves and crowns that sit on top of the body. */
function drawTop(S: Api, c: SkCanvas, tier: number, cx: number, cy: number, R: number): void {
  const top = cy - R;
  switch (tier) {
    case 0: {
      const crown = star(S, cx, top + R * 0.12, R * 0.3, R * 0.13, 5);
      c.drawPath(crown, fill(S, '#252E7E'));
      break;
    }
    case 1:
      stem(S, c, cx + 2, top + 6, R * 0.5, R * 0.3, 5);
      leaf(S, c, cx + R * 0.2, top - R * 0.28, R * 0.5, -0.45);
      break;
    case 2: {
      const sepals = star(S, cx, top + R * 0.1, R * 0.5, R * 0.2, 6);
      c.drawPath(sepals, fill(S, LEAF));
      c.drawPath(sepals, stroke(S, LEAF_DARK, 3));
      stem(S, c, cx, top + 2, R * 0.28, 4, 6);
      break;
    }
    case 3:
      c.drawCircle(cx + R * 0.62, top + R * 0.28, R * 0.12, fill(S, FRUIT_STYLES[3].base));
      leaf(S, c, cx, top + 4, R * 0.5, -1.0);
      break;
    case 4:
      stem(S, c, cx, top + 6, R * 0.2, 2, 6);
      leaf(S, c, cx + 3, top + 2, R * 0.55, -0.35);
      break;
    case 5:
      c.drawOval(
        S.XYWHRect(cx - R * 0.22, top + 2, R * 0.44, R * 0.16),
        fill(S, FRUIT_STYLES[5].dark, 0.6),
      );
      stem(S, c, cx, top + 8, R * 0.42, -R * 0.12, 7);
      leaf(S, c, cx + 2, top - 4, R * 0.6, -0.4);
      break;
    case 6:
      leaf(S, c, cx - 2, top + 4, R * 0.6, -2.5);
      break;
    case 7:
      for (const [dx, h, a] of [
        [-0.32, 0.45, -2.2],
        [-0.16, 0.62, -1.85],
        [0, 0.72, -1.5708],
        [0.16, 0.62, -1.29],
        [0.32, 0.45, -0.94],
      ]) {
        const bx = cx + dx * R;
        const by = top + 10;
        const len = R * h;
        const p = S.PathBuilder.Make();
        p.moveTo(bx - 9, by);
        p.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len);
        p.lineTo(bx + 9, by);
        p.close();
        c.drawPath(p.build(), fill(S, LEAF));
        c.drawPath(p.build(), stroke(S, LEAF_DARK, 2.5));
      }
      break;
    case 8:
      stem(S, c, cx, top + 4, R * 0.22, 6, 7);
      break;
    case 9: {
      const p = S.PathBuilder.Make();
      p.moveTo(cx - 9, top + 10);
      p.lineTo(cx - 7, top - R * 0.3);
      p.quadTo(cx + 6, top - R * 0.42, cx + 13, top - R * 0.28);
      p.lineTo(cx + 9, top + 10);
      p.close();
      c.drawPath(p.build(), fill(S, '#5E7F2E'));
      c.drawPath(p.build(), stroke(S, '#3F5A1C', 3));
      break;
    }
    case 10: {
      const curl = S.PathBuilder.Make();
      curl.moveTo(cx, top + 4);
      curl.cubicTo(cx + 4, top - 16, cx + 22, top - 14, cx + 16, top - 4);
      c.drawPath(curl.build(), stroke(S, '#5E7F2E', 5));
      break;
    }
    default:
      break;
  }
}

function drawFace(S: Api, c: SkCanvas, cx: number, cy: number, R: number, blink: boolean): void {
  const ex = R * 0.3;
  const ey = cy + R * 0.02;
  const blush = fill(S, '#FF6F7D', 0.38);
  c.drawOval(S.XYWHRect(cx - R * 0.62, cy + R * 0.16, R * 0.3, R * 0.17), blush);
  c.drawOval(S.XYWHRect(cx + R * 0.32, cy + R * 0.16, R * 0.3, R * 0.17), blush);
  for (const side of [-1, 1]) {
    const x = cx + side * ex;
    if (blink) {
      const lid = S.PathBuilder.Make();
      lid.moveTo(x - R * 0.13, ey);
      lid.quadTo(x, ey + R * 0.1, x + R * 0.13, ey);
      c.drawPath(lid.build(), stroke(S, FACE_INK, R * 0.055));
    } else {
      c.drawOval(S.XYWHRect(x - R * 0.13, ey - R * 0.16, R * 0.26, R * 0.32), fill(S, '#FFFFFF'));
      c.drawOval(S.XYWHRect(x - R * 0.085, ey - R * 0.08, R * 0.17, R * 0.21), fill(S, FACE_INK));
      c.drawCircle(x - R * 0.03, ey - R * 0.03, R * 0.04, fill(S, '#FFFFFF'));
    }
  }
  const smile = S.PathBuilder.Make();
  smile.moveTo(cx - R * 0.12, cy + R * 0.24);
  smile.quadTo(cx, cy + R * 0.36, cx + R * 0.12, cy + R * 0.24);
  c.drawPath(smile.build(), stroke(S, FACE_INK, R * 0.05));
}

/** Colour-blind badge: a distinct glyph per tier at the lower right. */
function drawSymbol(S: Api, c: SkCanvas, tier: number, cx: number, cy: number, R: number): void {
  const bx = cx + R * 0.56;
  const by = cy + R * 0.56;
  const br = R * 0.3;
  c.drawCircle(bx, by, br, fill(S, '#FFFFFF'));
  c.drawCircle(bx, by, br, stroke(S, FACE_INK, 3));
  const ink = fill(S, FACE_INK);
  const g = br * 0.55;
  const p = S.PathBuilder.Make();
  switch (tier) {
    case 0:
      c.drawCircle(bx, by, g * 0.45, ink);
      return;
    case 1:
      p.moveTo(bx, by - g);
      p.lineTo(bx + g, by + g * 0.75);
      p.lineTo(bx - g, by + g * 0.75);
      p.close();
      break;
    case 2:
      p.addRect(S.XYWHRect(bx - g * 0.8, by - g * 0.8, g * 1.6, g * 1.6));
      break;
    case 3:
      p.moveTo(bx, by - g);
      p.lineTo(bx + g, by);
      p.lineTo(bx, by + g);
      p.lineTo(bx - g, by);
      p.close();
      break;
    case 4:
      c.drawPath(star(S, bx, by + g * 0.08, g * 1.05, g * 0.45, 5), ink);
      return;
    case 5:
      p.addRect(S.XYWHRect(bx - g, by - g * 0.28, g * 2, g * 0.56));
      p.addRect(S.XYWHRect(bx - g * 0.28, by - g, g * 0.56, g * 2));
      break;
    case 6:
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        if (k === 0) p.moveTo(bx + Math.cos(a) * g, by + Math.sin(a) * g);
        else p.lineTo(bx + Math.cos(a) * g, by + Math.sin(a) * g);
      }
      p.close();
      break;
    case 7:
      c.drawCircle(bx - g * 0.5, by, g * 0.38, ink);
      c.drawCircle(bx + g * 0.5, by, g * 0.38, ink);
      return;
    case 8:
      c.drawCircle(bx, by - g * 0.5, g * 0.32, ink);
      c.drawCircle(bx - g * 0.55, by + g * 0.4, g * 0.32, ink);
      c.drawCircle(bx + g * 0.55, by + g * 0.4, g * 0.32, ink);
      return;
    case 9:
      c.drawCircle(bx, by, g * 0.75, stroke(S, FACE_INK, g * 0.4));
      return;
    default: {
      const x = stroke(S, FACE_INK, g * 0.42);
      const a = S.PathBuilder.Make();
      a.moveTo(bx - g * 0.75, by - g * 0.75);
      a.lineTo(bx + g * 0.75, by + g * 0.75);
      a.moveTo(bx + g * 0.75, by - g * 0.75);
      a.lineTo(bx - g * 0.75, by + g * 0.75);
      c.drawPath(a.build(), x);
      return;
    }
  }
  c.drawPath(p.build(), ink);
}

export interface FruitOptions {
  blink: boolean;
  symbol: boolean;
  face: boolean;
}

/** Draws one fruit centred at (cx, cy) with body radius R. */
export function drawFruit(
  S: Api,
  c: SkCanvas,
  tier: number,
  cx: number,
  cy: number,
  R: number,
  o: FruitOptions,
): void {
  const st = FRUIT_STYLES[tier];
  // Soft contact shadow under the body.
  c.drawOval(S.XYWHRect(cx - R * 0.8, cy + R * 0.78, R * 1.6, R * 0.3), fill(S, '#000000', 0.12));

  // Body: radial gradient lit from the upper left.
  const body = S.Paint();
  body.setAntiAlias(true);
  body.setShader(
    S.Shader.MakeRadialGradient(
      S.Point(cx - R * 0.35, cy - R * 0.4),
      R * 1.55,
      [S.Color(st.light), S.Color(st.base), S.Color(st.dark)],
      [0, 0.5, 1],
      TILE_CLAMP,
    ),
  );
  c.drawCircle(cx, cy, R, body);

  c.save();
  c.clipPath(circlePath(S, cx, cy, R), CLIP_INTERSECT, true);
  drawPattern(S, c, tier, cx, cy, R);
  // Rim shadow: darkens the lower edge.
  const rim = S.Paint();
  rim.setAntiAlias(true);
  rim.setShader(
    S.Shader.MakeRadialGradient(
      S.Point(cx, cy - R * 0.15),
      R * 1.12,
      [S.Color('rgba(0,0,0,0)'), S.Color('rgba(0,0,0,0)'), S.Color('rgba(40,20,0,0.28)')],
      [0, 0.78, 1],
      TILE_CLAMP,
    ),
  );
  c.drawCircle(cx, cy, R, rim);
  c.restore();

  // Highlight.
  const hi = S.Paint();
  hi.setAntiAlias(true);
  hi.setShader(
    S.Shader.MakeRadialGradient(
      S.Point(cx - R * 0.42, cy - R * 0.48),
      R * 0.42,
      [S.Color('rgba(255,255,255,0.85)'), S.Color('rgba(255,255,255,0)')],
      null,
      TILE_CLAMP,
    ),
  );
  c.drawOval(S.XYWHRect(cx - R * 0.78, cy - R * 0.78, R * 0.72, R * 0.6), hi);
  c.drawCircle(cx, cy, R - 1.5, stroke(S, st.dark, 3, 0.55));

  drawTop(S, c, tier, cx, cy, R);
  if (o.face) drawFace(S, c, cx, cy, R, o.blink);
  if (o.symbol) drawSymbol(S, c, tier, cx, cy, R);
}

/** Pixel rect of a sprite in the sheet. */
export function spriteX(tier: number): number {
  'worklet';
  return tier * CELL;
}

export function spriteY(row: number): number {
  'worklet';
  return row * CELL;
}

/**
 * Renders the whole sheet (11 tiers x 4 variants) on an offscreen surface and
 * returns a CPU-backed image that can be shared with the UI thread.
 */
export function buildFruitSheet(
  S: Api,
  faces: boolean,
  hueMatrix: number[] | null = null,
): SkImage {
  const w = CELL * ATLAS_COLS;
  const h = CELL * ATLAS_ROWS;
  const surface = S.Surface.MakeOffscreen(w, h) ?? S.Surface.Make(w, h);
  if (!surface) throw new Error('fruit atlas: cannot create surface');
  const c = surface.getCanvas();
  c.clear(S.Color('transparent'));
  for (let row = 0; row < ATLAS_ROWS; row++) {
    const blink = row % 2 === 1;
    const symbol = row >= 2;
    for (let tier = 0; tier < ATLAS_COLS; tier++) {
      drawFruit(S, c, tier, tier * CELL + CELL_CX, row * CELL + CELL_CY, FRUIT_R, {
        blink,
        symbol,
        face: faces,
      });
    }
  }
  surface.flush();
  let img = surface.makeImageSnapshot();
  if (hueMatrix) {
    // Theme hue rotation, applied once to the whole sheet.
    const tinted = S.Surface.MakeOffscreen(w, h) ?? S.Surface.Make(w, h);
    if (tinted) {
      const tc = tinted.getCanvas();
      tc.clear(S.Color('transparent'));
      const p = S.Paint();
      p.setColorFilter(S.ColorFilter.MakeMatrix(hueMatrix));
      tc.drawImage(img, 0, 0, p);
      tinted.flush();
      img = tinted.makeImageSnapshot();
    }
  }
  return img.makeNonTextureImage() ?? img;
}
