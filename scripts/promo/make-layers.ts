/// <reference types="node" />
// Renders the static layers for the Mergely promo video (1920 x 1080):
//   - per-scene background (warm brand gradient, glow, floating fruits, card
//     shadow) and text overlay PNGs
//   - rounded-corner alpha masks and rims for the phone-screen cards
//   - intro and end-card PNG frame sequences (icon pop, wordmark, tagline)
// Text is outlines from the brand fonts and the fruits are the game's own art
// (scripts/storeArt.ts). Run by build-promo.sh:
//   tsx --require ./scripts/preview/register.cjs scripts/promo/make-layers.ts <outDir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp, { type OverlayOptions } from 'sharp';

import {
  BRAND,
  ROOT,
  brandDefs,
  centredLine,
  fmt,
  fonts,
  fruitSprite,
  measure,
  rng,
  sparkle,
  spriteImage,
  textPath,
  wordmark,
} from '../storeArt';

const OUT = process.argv[2] ?? join(process.cwd(), 'work', 'layers');
mkdirSync(OUT, { recursive: true });

const W = 1920;
const H = 1080;
const FPS = 30;

interface Card {
  w: number;
  h: number;
  r: number;
}
interface Scene {
  id: string;
  side: 'left' | 'right';
  glow: string;
  head: string;
  sub: string;
  card: Card;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Phone captures are cropped to 1080 x 2240 (status bar and gesture area removed). */
const CARD: Card = { w: 472, h: 980, r: 40 };
/** Scene definitions: must match build-promo.sh. */
const SCENES: Scene[] = [
  { id: 's1', side: 'right', glow: '#FF9F43', head: 'Drop, merge,\n*grow bigger*', sub: 'Two of a kind make a bigger fruit', card: CARD },
  { id: 's2', side: 'left', glow: '#FF6B3D', head: 'Chain\n*combos*', sub: 'Merge in a row, score more', card: CARD },
  { id: 's3', side: 'right', glow: '#F06595', head: 'Collect all\n*11 fruits*', sub: 'From blueberry to watermelon', card: CARD },
  { id: 's4', side: 'left', glow: '#4DABF7', head: 'Cozy *themes*\nfor your jar', sub: '', card: CARD },
  { id: 's5', side: 'right', glow: '#FFC94A', head: 'A new challenge\n*every day*', sub: '', card: CARD },
];

const CARD_CX = { right: 1330, left: 590 };
const TEXT_MAX_W = 740;

const cardBox = (scene: Scene): Box => {
  const { w, h } = scene.card;
  return { x: Math.round(CARD_CX[scene.side] - w / 2), y: Math.round((H - h) / 2), w, h };
};
/** Text column centre: the middle of the free space beside the card. */
const textCx = (scene: Scene): number => {
  const { x, w } = cardBox(scene);
  return scene.side === 'right' ? x / 2 + 20 : (x + w + W) / 2 - 20;
};

const defs = (glow: string, glowCx: number, glowCy: number, glowR: number) => `
  ${brandDefs}
  <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1">
    <stop offset="0" stop-color="${BRAND.paper}"/>
    <stop offset="0.55" stop-color="${BRAND.paperAlt}"/>
    <stop offset="1" stop-color="${BRAND.peach}"/>
  </linearGradient>
  <radialGradient id="topGlow" gradientUnits="userSpaceOnUse" cx="${W / 2}" cy="-80" r="900">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.85"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${fmt(glowCx)}" cy="${fmt(glowCy)}" r="${fmt(glowR)}">
    <stop offset="0" stop-color="${glow}" stop-opacity="0.32"/>
    <stop offset="0.55" stop-color="${glow}" stop-opacity="0.08"/>
    <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
    <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
  <filter id="textShadow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="30"/></filter>`;

function bokeh(seed: number): string {
  const random = rng(seed * 7 + 3);
  const out: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    out.push(
      `<circle cx="${fmt(random() * W)}" cy="${fmt(random() * H)}" r="${fmt(40 + random() * 90)}" fill="#FFFFFF" fill-opacity="${fmt(0.25 + random() * 0.3)}"/>`,
    );
  }
  return out.join('');
}

/** Floating fruits, kept away from the card, the text column and each other. */
async function fruits(seed: number, avoid: Box[], count = 8): Promise<string> {
  const random = rng(seed);
  const out: string[] = [];
  const placed: { x: number; y: number; r: number }[] = [];
  let tries = 0;
  while (out.length < count && tries < 600) {
    tries += 1;
    const tier = Math.floor(random() * 8);
    const r = 20 + random() * 24 + tier * 3;
    const x = random() * W;
    const y = 60 + random() * (H - 120);
    const hit = avoid.some(
      (b) => x > b.x - r - 20 && x < b.x + b.w + r + 20 && y > b.y - r - 20 && y < b.y + b.h + r + 20,
    );
    const crowded = placed.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + r) * 1.6);
    if (hit || crowded) continue;
    placed.push({ x, y, r });
    out.push(spriteImage(await fruitSprite(tier, r), x, y, Math.round((random() - 0.5) * 40)));
  }
  return out.join('');
}

const wave = (glow: string) => `
  <path d="M0 930 C 380 870 700 990 1080 930 S 1650 880 1920 910 L1920 1080 L0 1080 Z" fill="${glow}" fill-opacity="0.12"/>
  <path d="M0 990 C 420 950 820 1040 1240 990 S 1760 960 1920 980 L1920 1080 L0 1080 Z" fill="${BRAND.primary}" fill-opacity="0.08"/>`;

async function backgroundSvg(o: {
  glow: string;
  seed: number;
  glowCx: number;
  glowCy: number;
  glowR: number;
  avoid: Box[];
  shadowBox?: Box;
  shadowR?: number;
}): Promise<string> {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${defs(o.glow, o.glowCx, o.glowCy, o.glowR)}</defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <path d="M520 -40 L680 -40 L380 1080 L120 1080 Z" fill="url(#ray)" opacity="0.5"/>
  <path d="M1300 -40 L1400 -40 L1760 1080 L1560 1080 Z" fill="url(#ray)" opacity="0.45"/>
  <rect width="${W}" height="${H}" fill="url(#topGlow)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <g filter="url(#blur)">${bokeh(o.seed)}</g>
  ${wave(o.glow)}
  ${await fruits(o.seed + 11, o.avoid)}
  ${
    o.shadowBox
      ? `<rect x="${o.shadowBox.x}" y="${o.shadowBox.y + 24}" width="${o.shadowBox.w}" height="${o.shadowBox.h}" rx="${o.shadowR ?? 40}" fill="#8A4B12" fill-opacity="0.35" filter="url(#shadow)"/>`
      : ''
  }
</svg>`;
}

/** Headline + subline + sparkles in the text column, on a transparent canvas. */
function textSvg(scene: Scene): string {
  const cx = textCx(scene);
  const lines = scene.head.split('\n');
  const widest = Math.max(...lines.map((l) => measure(fonts.brand, l.replaceAll('*', ''), 100)));
  const size = Math.min(118, Math.floor((TEXT_MAX_W / widest) * 100));
  const gap = size * 1.1;
  const subSize = 44;
  const blockH = (lines.length - 1) * gap + size * 0.75 + (scene.sub ? 30 + subSize : 0);
  const top = H / 2 - blockH / 2 + size * 0.75 - 10;
  const head = lines.map((l, i) => centredLine(fonts.brand, l, cx, top + i * gap, size));
  const subBaseline = top + (lines.length - 1) * gap + 30 + subSize + 14;
  const sub = scene.sub ? centredLine(fonts.sans, scene.sub, cx, subBaseline, subSize) : null;
  const first = head[0];
  const nearY = top - size * 0.45;
  const sparkles = [
    sparkle(first.left - 46, nearY, 18, BRAND.gold),
    sparkle(first.left - 18, nearY + 42, 7, BRAND.primary, 0.7),
    sparkle(first.left + first.width + 44, nearY + 30, 15, BRAND.gold),
    sparkle(first.left + first.width + 22, nearY - 8, 6, BRAND.primary, 0.7),
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>${defs('#000', 0, 0, 1)}</defs>
    <g filter="url(#textShadow)" fill="#8A4B12" fill-opacity="0.18" transform="translate(0 6)">
      ${head.map((l) => `<path d="${l.plain} ${l.accent}"/>`).join('')}
    </g>
    ${head.map((l) => `<path d="${l.plain}" fill="${BRAND.ink}"/><path d="${l.accent}" fill="url(#accentFill)"/>`).join('')}
    ${sub ? `<path d="${sub.plain}" fill="${BRAND.inkSoft}"/>` : ''}
    ${sparkles}
  </svg>`;
}

const maskSvg = (w: number, h: number, r: number, backdrop = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${backdrop ? `<rect width="${w}" height="${h}" fill="#000"/>` : ''}<rect width="${w}" height="${h}" rx="${r}" fill="#fff"/></svg>`;
const rimSvg = (w: number, h: number, r: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="${r - 3}" fill="none" stroke="#FFFFFF" stroke-opacity="0.95" stroke-width="6"/><rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="${r}" fill="none" stroke="#D9B48C" stroke-opacity="0.9" stroke-width="2.5"/></svg>`;

async function png(svg: string, file: string, opts: { flatten?: boolean; gray?: boolean } = {}) {
  let img = sharp(Buffer.from(svg));
  if (opts.flatten) img = img.flatten({ background: BRAND.paper }).removeAlpha();
  if (opts.gray) img = img.flatten({ background: '#000' }).greyscale().removeAlpha();
  await img.png().toFile(join(OUT, file));
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
};

async function main(): Promise<void> {
  // ---------- scene layers ----------
  const layout: Record<string, Box> = {};
  for (const [i, scene] of SCENES.entries()) {
    const box = cardBox(scene);
    const textBox = { x: textCx(scene) - TEXT_MAX_W / 2 - 40, y: 250, w: TEXT_MAX_W + 80, h: 580 };
    await png(
      await backgroundSvg({
        glow: scene.glow,
        seed: i + 1,
        glowCx: box.x + box.w / 2,
        glowCy: H / 2,
        glowR: 720,
        avoid: [box, textBox],
        shadowBox: box,
        shadowR: scene.card.r,
      }),
      `bg_${scene.id}.png`,
      { flatten: true },
    );
    await png(textSvg(scene), `text_${scene.id}.png`);
    await png(maskSvg(box.w, box.h, scene.card.r), `mask_${scene.id}.png`, { gray: true });
    await png(rimSvg(box.w, box.h, scene.card.r), `rim_${scene.id}.png`);
    layout[scene.id] = box;
  }
  writeFileSync(join(OUT, 'layout.json'), JSON.stringify(layout, null, 2));

  // ---------- intro / end card sequences ----------
  const ICON = 300;
  const iconRadius = Math.round(ICON * 0.23);
  const iconBase = await sharp(join(ROOT, 'assets', 'images', 'icon.png'))
    .resize(ICON, ICON, { kernel: 'lanczos3' })
    .ensureAlpha()
    .composite([
      { input: Buffer.from(maskSvg(ICON, ICON, iconRadius, false)), blend: 'dest-in' },
      { input: Buffer.from(rimSvg(ICON, ICON, iconRadius)), blend: 'over' },
    ])
    .png()
    .toBuffer();

  const cardBg = async (seed: number) =>
    sharp(
      Buffer.from(
        await backgroundSvg({
          glow: BRAND.primary,
          seed,
          glowCx: W / 2,
          glowCy: 420,
          glowR: 760,
          avoid: [{ x: 460, y: 120, w: 1000, h: 820 }],
        }),
      ),
    )
      .flatten({ background: BRAND.paper })
      .removeAlpha()
      .png()
      .toBuffer();

  const iconShadow = (cx: number, cy: number, size: number, opacity: number) =>
    `<rect x="${fmt(cx - size / 2)}" y="${fmt(cy - size / 2 + 22)}" width="${fmt(size)}" height="${fmt(size)}" rx="${fmt(size * 0.23)}" fill="#8A4B12" fill-opacity="${fmt(0.4 * opacity)}" filter="url(#shadow)"/>`;

  const renderSequence = async (o: {
    prefix: string;
    frames: number;
    seed: number;
    tagline: string;
    pill: boolean;
  }) => {
    const bg = await cardBg(o.seed);
    const ICON_CY = 320;
    const WM_BASE = 690;
    const TAG_BASE = 790;
    for (let f = 0; f < o.frames; f += 1) {
      const t = f / FPS;
      const pi = clamp((t - 0.1) / 0.55);
      const iconScale = pi <= 0 ? 0.001 : 0.55 + 0.45 * easeOutBack(pi);
      const iconOp = clamp(pi * 2.5);
      const pw = easeOutCubic(clamp((t - 0.45) / 0.55));
      const pt = easeOutCubic(clamp((t - 0.8) / 0.55));
      const wm = wordmark('Mergely', W / 2, WM_BASE + (1 - pw) * 40, 170);
      let tagSvg: string;
      if (o.pill) {
        const size = 44;
        const tw = measure(fonts.sansBold, o.tagline, size);
        const ph = 92;
        const pillW = tw + 110;
        const py = TAG_BASE - 26 + (1 - pt) * 30;
        const tx = W / 2 - tw / 2;
        tagSvg = `<g opacity="${fmt(pt)}">
          <rect x="${fmt(W / 2 - pillW / 2)}" y="${fmt(py + 8)}" width="${fmt(pillW)}" height="${ph}" rx="${ph / 2}" fill="${BRAND.primaryLip}"/>
          <rect x="${fmt(W / 2 - pillW / 2)}" y="${fmt(py)}" width="${fmt(pillW)}" height="${ph}" rx="${ph / 2}" fill="url(#orangePill)"/>
          <path d="${textPath(fonts.sansBold, o.tagline, tx, py + ph / 2 + size * 0.36, size)}" fill="#FFFFFF"/>
        </g>`;
      } else {
        const size = 48;
        const tracking = 6;
        const tw = measure(fonts.sans, o.tagline, size, tracking);
        tagSvg = `<path opacity="${fmt(pt)}" d="${textPath(fonts.sans, o.tagline, W / 2 - tw / 2, TAG_BASE + (1 - pt) * 24, size, tracking)}" fill="${BRAND.inkSoft}"/>`;
      }
      const sparkles =
        pw > 0
          ? `<g opacity="${fmt(pw)}">${sparkle(wm.left - 50, WM_BASE - 130, 22, BRAND.gold)}${sparkle(wm.left - 16, WM_BASE - 80, 9, BRAND.primary, 0.75)}${sparkle(wm.left + wm.width + 50, WM_BASE - 104, 18, BRAND.gold)}${sparkle(wm.left + wm.width + 24, WM_BASE - 150, 8, BRAND.primary, 0.75)}</g>`
          : '';
      const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
        <defs>${defs('#000', 0, 0, 1)}</defs>
        ${iconOp > 0 ? iconShadow(W / 2, ICON_CY, ICON * iconScale, iconOp) : ''}
        <g opacity="${fmt(pw)}">${wm.svg}</g>
        ${sparkles}
        ${tagSvg}
      </svg>`;
      const layers: OverlayOptions[] = [{ input: Buffer.from(overlay), left: 0, top: 0 }];
      if (iconOp > 0) {
        const s = Math.max(2, Math.round(ICON * iconScale));
        const icon = await sharp(iconBase)
          .resize(s, s, { kernel: 'lanczos3' })
          .linear([1, 1, 1, iconOp], [0, 0, 0, 0])
          .png()
          .toBuffer();
        layers.push({ input: icon, left: Math.round(W / 2 - s / 2), top: Math.round(ICON_CY - s / 2) });
      }
      await sharp(bg)
        .composite(layers)
        .removeAlpha()
        .png({ compressionLevel: 1 })
        .toFile(join(OUT, `${o.prefix}_${String(f).padStart(3, '0')}.png`));
    }
  };

  await renderSequence({
    prefix: 'intro',
    frames: Number(process.env.INTRO_FRAMES ?? 84),
    seed: 21,
    tagline: 'Fruit Merge Puzzle',
    pill: false,
  });
  await renderSequence({
    prefix: 'outro',
    frames: Number(process.env.OUTRO_FRAMES ?? 114),
    seed: 33,
    tagline: 'Free on Google Play',
    pill: true,
  });
  console.log('layers written to', OUT);
}

void main();
