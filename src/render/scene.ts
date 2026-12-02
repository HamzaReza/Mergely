// Per-frame scene drawing on the UI thread. Draws into a Skia canvas: cached
// static layers, the danger line, every body from one drawAtlas call, the
// hovering and next fruit, and effects. Buffers are created once and reused.

import {
  Skia,
  type SkCanvas,
  type SkColor,
  type SkFont,
  type SkImage,
  type SkPaint,
  type SkPicture,
  type SkRect,
  type SkRSXform,
} from '@shopify/react-native-skia';

import {
  CAPACITY,
  DANGER_FLASH_STEPS,
  DANGER_Y,
  JAR_H,
  JAR_W,
  POP_STEPS,
  RADII,
  SPAWN_Y,
  type World,
} from '@shared/sim';

import type { GameState } from '@/game/controller';
import { PHASE_OVER, canDrop } from '@/game/controller';

import {
  FLOAT_LIFE_S,
  MAX_FLOATS,
  MAX_PARTICLES,
  MAX_RINGS,
  PARTICLE_LIFE_S,
  RING_LIFE_S,
  popScale,
  shakeOffset,
  type Effects,
} from './effects';
import { ATLAS_COLS, CELL, CELL_CX, CELL_CY, FRUIT_R, FRUIT_STYLES, spriteRow } from './fruitArt';
import type { Layout } from './layout';

const BLINK_MIN_TIER = 5;
const BLINK_PERIOD = 420;
const BLINK_STEPS = 9;

export interface SceneAssets {
  atlas: SkImage;
  staticBack: SkPicture;
  staticFront: SkPicture;
  font: SkFont;
  dangerColor: string;
  dangerFlashColor: string;
  /** Floating points text. */
  textColor: string;
}

export interface SceneOptions {
  colorBlind: boolean;
  lowQuality: boolean;
  reducedMotion: boolean;
  /** 0..1, game-over desaturation. */
  desaturate: number;
  /** Seconds since start, for the danger pulse. */
  time: number;
  /** Hammer mode: no hovering fruit; fruits get a target ring. */
  hammerMode: boolean;
}

export interface SceneBuffers {
  srcs: SkRect[];
  dsts: SkRSXform[];
  sprites: SkRect[];
  plain: SkPaint;
  fade: SkPaint;
  line: SkPaint;
  dot: SkPaint;
  text: SkPaint;
  tierColors: SkColor[];
}

export function createSceneBuffers(): SceneBuffers {
  'worklet';
  const sprites: SkRect[] = [];
  for (let row = 0; row < 4; row++) {
    for (let tier = 0; tier < ATLAS_COLS; tier++) {
      sprites.push(Skia.XYWHRect(tier * CELL, row * CELL, CELL, CELL));
    }
  }
  const srcs: SkRect[] = [];
  const dsts: SkRSXform[] = [];
  for (let i = 0; i < CAPACITY; i++) {
    srcs.push(sprites[0]);
    dsts.push(Skia.RSXform(0, 0, -1000, -1000));
  }
  const plain = Skia.Paint();
  plain.setAntiAlias(true);
  const fade = Skia.Paint();
  fade.setAntiAlias(true);
  const line = Skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(1);
  line.setStrokeCap(1);
  const dot = Skia.Paint();
  dot.setAntiAlias(true);
  const text = Skia.Paint();
  text.setAntiAlias(true);
  const tierColors: SkColor[] = [];
  for (let t = 0; t < FRUIT_STYLES.length; t++) tierColors.push(Skia.Color(FRUIT_STYLES[t].base));
  return { srcs, dsts, sprites, plain, fade, line, dot, text, tierColors };
}

function spriteFor(b: SceneBuffers, tier: number, blink: boolean, symbol: boolean): SkRect {
  'worklet';
  return b.sprites[spriteRow(blink, symbol) * ATLAS_COLS + tier];
}

/** Screen-space scale of a sprite so its body radius matches `radius` points. */
function spriteScale(radiusPts: number): number {
  'worklet';
  return radiusPts / FRUIT_R;
}

function drawSprite(
  c: SkCanvas,
  a: SceneAssets,
  b: SceneBuffers,
  tier: number,
  cx: number,
  cy: number,
  radiusPts: number,
  paint: SkPaint,
  symbol: boolean,
): void {
  'worklet';
  const s = spriteScale(radiusPts);
  const src = spriteFor(b, tier, false, symbol);
  const dst = Skia.XYWHRect(cx - CELL_CX * s, cy - CELL_CY * s, CELL * s, CELL * s);
  c.drawImageRect(a.atlas, src, dst, paint);
}

function grayscale(amount: number): number[] {
  'worklet';
  const k = 1 - amount;
  const r = 0.2126 * amount;
  const g = 0.7152 * amount;
  const bl = 0.0722 * amount;
  return [r + k, g, bl, 0, 0, r, g + k, bl, 0, 0, r, g, bl + k, 0, 0, 0, 0, 0, 1, 0];
}

export function drawScene(
  c: SkCanvas,
  l: Layout,
  g: GameState | null,
  fx: Effects | null,
  a: SceneAssets,
  b: SceneBuffers,
  o: SceneOptions,
): void {
  'worklet';
  c.drawPicture(a.staticBack);
  if (g === null) {
    c.drawPicture(a.staticFront);
    return;
  }
  const w: World = g.world;
  const sc = l.scale;
  c.save();
  if (fx !== null && !o.reducedMotion && !o.lowQuality) {
    c.translate(shakeOffset(fx, 0), shakeOffset(fx, 1));
  }

  // Danger line: pulses red once something has sat above it for 1 s.
  const flashing = w.dangerSteps >= DANGER_FLASH_STEPS;
  const pulse = flashing ? 0.55 + 0.45 * Math.sin(o.time * 12) : 1;
  b.line.setColor(Skia.Color(flashing ? a.dangerFlashColor : a.dangerColor));
  b.line.setAlphaf(flashing ? pulse : 0.75);
  b.line.setStrokeWidth(flashing ? 3 : 2);
  const ly = l.boardY + DANGER_Y * sc;
  const dash = 10;
  for (let x = 0; x < JAR_W * sc; x += dash * 2) {
    c.drawLine(l.boardX + x, ly, l.boardX + Math.min(x + dash, JAR_W * sc), ly, b.line);
  }

  // Bodies: one atlas draw. Dead slots get a zero-scale transform.
  const desat = o.desaturate > 0;
  if (desat) b.plain.setColorFilter(Skia.ColorFilter.MakeMatrix(grayscale(o.desaturate)));
  for (let i = 0; i < CAPACITY; i++) {
    const xf = b.dsts[i];
    if (w.alive[i] === 0) {
      xf.set(0, 0, -1000, -1000);
      continue;
    }
    const tier = w.tier[i];
    const pop = o.reducedMotion ? 1 : popScale(w.popTimer[i], POP_STEPS);
    const s = spriteScale(w.r[i] * sc * pop);
    const blink =
      !o.lowQuality &&
      tier >= BLINK_MIN_TIER &&
      (w.step + w.id[i] * 53) % BLINK_PERIOD < BLINK_STEPS;
    b.srcs[i] = spriteFor(b, tier, blink, o.colorBlind);
    const cx = l.boardX + w.x[i] * sc;
    const cy = l.boardY + w.y[i] * sc;
    xf.set(s, 0, cx - CELL_CX * s, cy - CELL_CY * s);
  }
  c.drawAtlas(a.atlas, b.srcs, b.dsts, b.plain);
  if (desat) b.plain.setColorFilter(null);

  c.drawPicture(a.staticFront);

  if (o.hammerMode) {
    // Target rings on every fruit while choosing what to hammer.
    b.line.setColor(Skia.Color('#E11D48'));
    b.line.setAlphaf(0.55 + 0.35 * Math.sin(o.time * 8));
    b.line.setStrokeWidth(2.5);
    for (let i = 0; i < CAPACITY; i++) {
      if (w.alive[i] === 0) continue;
      c.drawCircle(l.boardX + w.x[i] * sc, l.boardY + w.y[i] * sc, w.r[i] * sc + 3, b.line);
    }
  }

  // Hovering fruit and its guide line.
  if (g.phase !== PHASE_OVER && !o.hammerMode) {
    const ready = canDrop(g);
    const hx = l.boardX + g.aimX * sc;
    const hy = l.boardY + SPAWN_Y * sc;
    b.line.setColor(Skia.Color('#6B5744'));
    b.line.setAlphaf(ready ? 0.45 : 0.18);
    b.line.setStrokeWidth(2);
    // The guide stops at the first fruit below in this column (or the floor).
    let stopY = JAR_H;
    for (let i = 0; i < CAPACITY; i++) {
      if (w.alive[i] === 0) continue;
      const dx = w.x[i] - g.aimX;
      const r = w.r[i];
      if (dx > r || dx < -r || w.y[i] < SPAWN_Y) continue;
      const top = w.y[i] - Math.sqrt(r * r - dx * dx);
      if (top < stopY) stopY = top;
    }
    const endY = l.boardY + stopY * sc;
    for (let y = hy + RADII[g.current] * sc + 6; y < endY; y += 14) {
      c.drawLine(hx, y, hx, Math.min(y + 5, endY), b.line);
    }
    b.fade.setAlphaf(ready ? 1 : 0.45);
    drawSprite(c, a, b, g.current, hx, hy, RADII[g.current] * sc, b.fade, o.colorBlind);
  }

  // Next fruit preview (HUD area), drawn at a fixed size.
  b.fade.setAlphaf(1);
  drawSprite(c, a, b, g.next, l.nextX, l.nextY, l.nextSize / 2, b.fade, o.colorBlind);

  if (fx !== null) {
    // Ring flashes.
    for (let i = 0; i < MAX_RINGS; i++) {
      const life = fx.rLife[i];
      if (life <= 0) continue;
      const t = 1 - life / RING_LIFE_S;
      b.line.setColor(Skia.Color('#FFFFFF'));
      b.line.setAlphaf(0.85 * (1 - t));
      b.line.setStrokeWidth(4 * (1 - t) + 1);
      c.drawCircle(
        l.boardX + fx.rx[i] * sc,
        l.boardY + fx.ry[i] * sc,
        fx.rr[i] * sc * (1 + 0.45 * t),
        b.line,
      );
    }
    // Particles.
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const life = fx.pLife[i];
      if (life <= 0) continue;
      b.dot.setColor(b.tierColors[fx.pTier[i]]);
      b.dot.setAlphaf(Math.min(1, (life / PARTICLE_LIFE_S) * 1.4));
      c.drawCircle(
        l.boardX + fx.px[i] * sc,
        l.boardY + fx.py[i] * sc,
        3.5 * Math.max(sc, 0.8),
        b.dot,
      );
    }
    // Floating "+N".
    for (let i = 0; i < MAX_FLOATS; i++) {
      const life = fx.fLife[i];
      if (life <= 0) continue;
      const label = '+' + fx.fPoints[i];
      const tw = a.font.measureText(label).width;
      b.text.setColor(Skia.Color(a.textColor));
      b.text.setAlphaf(Math.min(1, (life / FLOAT_LIFE_S) * 1.6));
      c.drawText(
        label,
        l.boardX + fx.fx[i] * sc - tw / 2,
        l.boardY + fx.fy[i] * sc,
        b.text,
        a.font,
      );
    }
  }
  c.restore();
}
