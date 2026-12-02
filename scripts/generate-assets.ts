/// <reference types="node" />
// Generates the app's image assets from the game's own fruit art (CanvasKit +
// sharp), so icons match the game exactly:
//   assets/images/icon.png                  1024, opaque
//   assets/images/adaptive-foreground.png   1024, transparent, inside the 66% safe zone
//   assets/images/adaptive-monochrome.png   1024, white silhouette on transparent
//   assets/images/splash-icon.png           1024, transparent
//   assets/images/notification-icon.png     96, white on transparent
//   assets/images/favicon.png               48
//   assets/store/icon-512.png               512, Play listing icon
//   assets/store/feature-graphic.png        1024x500, opaque 24-bit RGB (no alpha)
//   yarn gen:assets
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SkCanvas, Skia as SkiaApi } from '@shopify/react-native-skia';
import sharp, { type Sharp } from 'sharp';

import { drawFruit } from '../src/render/fruitArt';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const shim = require('./preview/skia-shim.cjs') as { ready: () => Promise<typeof SkiaApi> };

const ROOT = join(__dirname, '..');
const IMAGES = join(ROOT, 'assets', 'images');
const STORE = join(ROOT, 'assets', 'store');
const FONTS = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  'C:\\Windows\\Fonts\\arialbd.ttf',
];
const BG_TOP = '#FFF4E3';
const BG_BOTTOM = '#FFD9B0';

type S = typeof SkiaApi;

function png(S: S, w: number, h: number, draw: (c: SkCanvas) => void): Buffer {
  const surface = S.Surface.Make(w, h);
  if (!surface) throw new Error('no surface');
  const c = surface.getCanvas();
  c.clear(S.Color('transparent'));
  draw(c);
  return Buffer.from(surface.makeImageSnapshot().encodeToBytes());
}

function background(S: S, c: SkCanvas, w: number, h: number): void {
  const p = S.Paint();
  p.setShader(
    S.Shader.MakeLinearGradient(
      S.Point(0, 0),
      S.Point(0, h),
      [S.Color(BG_TOP), S.Color(BG_BOTTOM)],
      null,
      0,
    ),
  );
  c.drawRect(S.XYWHRect(0, 0, w, h), p);
}

/** Three glossy fruits (watermelon, orange, cherry) around a centre, sized to `size`. */
function trio(S: S, c: SkCanvas, cx: number, cy: number, size: number, face = true): void {
  const o = { blink: false, symbol: false, face };
  drawFruit(S, c, 10, cx - size * 0.1, cy + size * 0.06, size * 0.3, o);
  drawFruit(S, c, 4, cx + size * 0.24, cy + size * 0.16, size * 0.19, o);
  drawFruit(S, c, 1, cx + size * 0.16, cy - size * 0.2, size * 0.13, o);
}

/** White silhouette of a transparent image: solid pixels become white, soft shadows drop out. */
async function whiteSilhouette(input: Buffer): Promise<Sharp> {
  const { width = 0, height = 0 } = await sharp(input).metadata();
  const alpha = await sharp(input)
    .ensureAlpha()
    .extractChannel('alpha')
    .threshold(160)
    .raw()
    .toBuffer();
  return sharp({ create: { width, height, channels: 3, background: '#FFFFFF' } }).joinChannel(
    alpha,
    {
      raw: { width, height, channels: 1 },
    },
  );
}

async function main(): Promise<void> {
  const S = await shim.ready();
  mkdirSync(IMAGES, { recursive: true });
  mkdirSync(STORE, { recursive: true });

  const icon = png(S, 1024, 1024, (c) => {
    background(S, c, 1024, 1024);
    trio(S, c, 512, 500, 1024);
  });
  await sharp(icon).flatten({ background: BG_TOP }).png().toFile(join(IMAGES, 'icon.png'));
  await sharp(icon)
    .resize(512, 512)
    .flatten({ background: BG_TOP })
    .png()
    .toFile(join(STORE, 'icon-512.png'));
  await sharp(icon).resize(48, 48).png().toFile(join(IMAGES, 'favicon.png'));

  // Adaptive icon: keep the artwork inside the central 66% safe zone.
  const foreground = png(S, 1024, 1024, (c) => trio(S, c, 512, 512, 640));
  await sharp(foreground).png().toFile(join(IMAGES, 'adaptive-foreground.png'));
  // Monochrome: the same silhouette, white.
  await (await whiteSilhouette(foreground)).png().toFile(join(IMAGES, 'adaptive-monochrome.png'));

  await sharp(png(S, 1024, 1024, (c) => trio(S, c, 512, 512, 900)))
    .png()
    .toFile(join(IMAGES, 'splash-icon.png'));

  // Notification icon: a white single-fruit silhouette (Android tints it).
  const note = png(S, 384, 384, (c) =>
    drawFruit(S, c, 5, 192, 214, 130, { blink: false, symbol: false, face: false }),
  );
  await sharp(await (await whiteSilhouette(note)).png().toBuffer())
    .resize(96, 96)
    .png()
    .toFile(join(IMAGES, 'notification-icon.png'));

  // Feature graphic: opaque RGB, no alpha channel (Play rejects alpha).
  const fontPath = FONTS.find((f) => existsSync(f));
  const typeface = fontPath
    ? S.Typeface.MakeFreeTypeFaceFromData(S.Data.fromBytes(readFileSync(fontPath)))
    : null;
  const feature = png(S, 1024, 500, (c) => {
    background(S, c, 1024, 500);
    trio(S, c, 800, 250, 440);
    if (typeface) {
      const title = S.Paint();
      title.setColor(S.Color('#E8590C'));
      c.drawText('Mergely', 64, 248, title, S.Font(typeface, 108));
      const sub = S.Paint();
      sub.setColor(S.Color('#6B5744'));
      c.drawText('Fruit Merge Puzzle', 70, 316, sub, S.Font(typeface, 46));
    }
  });
  await sharp(feature)
    .flatten({ background: BG_TOP })
    .removeAlpha()
    .toColourspace('srgb')
    .png()
    .toFile(join(STORE, 'feature-graphic.png'));

  console.log(
    `assets written to assets/images and assets/store${typeface ? '' : ' (no font found: feature graphic without text)'}`,
  );
}

void main();
