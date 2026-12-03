/// <reference types="node" />
// Composes the Google Play screenshots from raw device captures in
// store-listing/assets/screenshots/raw/ (1080 x 2400 portrait `adb screencap`
// PNGs, light mode):
//   en/         7 phone shots, 1080 x 1920 portrait
//   tablet-7/   7 shots, 1920 x 1080 landscape
//   tablet-10/  7 shots, 2560 x 1440 landscape
// Each image gets the warm brand background with floating fruits (the game's
// own art), a headline and subline (outlines from Grandstander and DM Sans,
// see storeArt.ts) and the cropped app screen with rounded corners and a soft
// shadow. The status bar and the gesture area are always cropped away. All
// outputs are opaque 24-bit RGB.
//   yarn gen:screenshots
import { mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import sharp from 'sharp';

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
  type Sprite,
} from './storeArt';

const BASE_DIR = join(ROOT, 'store-listing', 'assets', 'screenshots');
const RAW_DIR = join(BASE_DIR, 'raw');
/** `SCREENSHOTS_OUT_DIR` redirects the phone set (e.g. for a localized set). */
const PHONE_DIR = process.env.SCREENSHOTS_OUT_DIR ?? join(BASE_DIR, 'en');

interface Panel {
  raw: string;
  /** [left, top, right, bottom] of the raw capture. */
  box: [number, number, number, number];
}

interface Shot {
  file: string;
  /** Lines split by \n, `*accent*` runs in brand orange. */
  headline: string;
  subline: string;
  /** One full-screen crop, or several cards cut from captures (stacked). */
  panels: Panel[];
  /** Phone-frame width for a single panel (default 780). */
  width?: number;
  /** Tint of the glow behind the screen. */
  glow: string;
  /** VIP extras: a big crown and perk pills (phone only). */
  vip?: boolean;
}

/** Full width, status bar and gesture area cropped: 1975 rows, as in Pourly's shots 1-6. */
const full = (raw: string, top = 110, bottom = 2085): Panel => ({
  raw,
  box: [0, top, 1080, bottom],
});

const SHOTS: Shot[] = [
  {
    file: '01-drop-merge-grow.png',
    headline: 'Drop, merge,\n*grow bigger*',
    subline: 'Two matching fruits make a bigger one',
    panels: [full('01-gameplay.png')],
    glow: '#FF9F43',
  },
  {
    file: '02-big-combos.png',
    headline: 'Chain *combos*,\nmake giant fruit',
    subline: 'Merge in a row to multiply your points',
    panels: [full('02-big-merge.png')],
    glow: '#FF6B3D',
  },
  {
    file: '03-cute-fruits.png',
    headline: 'Cute fruit,\n*cozy vibes*',
    subline: 'Quick games, real physics, instant retry',
    panels: [full('03-home.png', 350, 2325)],
    glow: '#FFC94A',
  },
  {
    file: '04-daily-challenge.png',
    headline: 'A new challenge\n*every day*',
    subline: 'Same fruit for everyone, one scored try',
    panels: [full('04-daily.png', 100, 2140)],
    width: 760,
    glow: '#FF8A3D',
  },
  {
    file: '05-collection.png',
    headline: 'Collect all\n*11 fruits*',
    subline: 'From blueberry to watermelon',
    panels: [full('05-collection.png')],
    glow: '#F06595',
  },
  {
    file: '06-themes.png',
    headline: 'Pretty *themes*\nfor your jar',
    subline: '8 looks, from Candy to Midnight',
    panels: [full('06-themes.png')],
    glow: '#4DABF7',
  },
  {
    file: '07-vip.png',
    headline: 'Go *VIP* for\ndaily rewards',
    subline: 'Optional subscription with extra perks',
    /**
     * The Shop's VIP card without its price buttons (a debug build shows test
     * prices) and the VIP-only Gold theme from the Themes screen.
     */
    panels: [
      { raw: '07-shop.png', box: [38, 1437, 1042, 1640] },
      { raw: '07-themes-gold.png', box: [39, 1836, 1041, 2300] },
    ],
    glow: BRAND.gold,
    vip: true,
  },
];

const VIP_PERKS = ['2× coins', 'Daily bonus', 'Gold theme', 'No ads between games'];

interface Frame {
  w: number;
  h: number;
  landscape: boolean;
  /** Output scale relative to the 1080 x 1920 / 1920 x 1080 design. */
  k: number;
}

const FRAMES: { dir: string; frame: Frame }[] = [
  { dir: PHONE_DIR, frame: { w: 1080, h: 1920, landscape: false, k: 1 } },
  { dir: join(BASE_DIR, 'tablet-7'), frame: { w: 1920, h: 1080, landscape: true, k: 1 } },
  {
    dir: join(BASE_DIR, 'tablet-10'),
    frame: { w: 2560, h: 1440, landscape: true, k: 2560 / 1920 },
  },
];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const size = (p: Panel) => ({ w: p.box[2] - p.box[0], h: p.box[3] - p.box[1] });

/** Where each panel goes. */
function placePanels(shot: Shot, f: Frame): Box[] {
  const { k } = f;
  if (shot.panels.length === 1) {
    const { w: cw, h: ch } = size(shot.panels[0]);
    if (!f.landscape) {
      const w = shot.width ?? 780;
      return [{ x: (f.w - w) / 2, y: 440, w, h: (ch * w) / cw }];
    }
    const h = 960 * k;
    const w = (cw * h) / ch;
    return [{ x: f.w * 0.7 - w / 2, y: (f.h - h) / 2, w, h }];
  }
  const w = (f.landscape ? 860 : 960) * k;
  const gap = 40 * k;
  const heights = shot.panels.map((p) => (size(p).h * w) / size(p).w);
  const total = heights.reduce((a, b) => a + b, 0) + gap * (heights.length - 1);
  let y = f.landscape ? (f.h - total) / 2 : 700;
  const x = f.landscape ? f.w * 0.69 - w / 2 : (f.w - w) / 2;
  return heights.map((h) => {
    const box = { x, y, w, h };
    y += h + gap;
    return box;
  });
}

/** Floating fruit sprites in the margins, kept off the screen and the text. */
async function floatingFruits(seed: number, f: Frame, avoid: Box[]): Promise<string> {
  const random = rng(seed);
  const out: string[] = [];
  const placed: { x: number; y: number; r: number }[] = [];
  let tries = 0;
  const count = f.landscape ? 9 : 7;
  while (out.length < count && tries < 600) {
    tries += 1;
    const tier = Math.floor(random() * 8);
    const r = (18 + random() * 26 + tier * 3) * f.k;
    const x = random() * f.w;
    const y = (f.landscape ? 60 : 380) * f.k + random() * (f.h - (f.landscape ? 120 : 420) * f.k);
    const hit = avoid.some(
      (b) => x > b.x - r * 0.4 && x < b.x + b.w + r * 0.4 && y > b.y - r && y < b.y + b.h + r,
    );
    const crowded = placed.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + r) * 1.5);
    if (hit || crowded || x < r * 0.2 || x > f.w - r * 0.2) continue;
    placed.push({ x, y, r });
    const sprite: Sprite = await fruitSprite(tier, r);
    const rotate = Math.round((random() - 0.5) * 40);
    out.push(spriteImage(sprite, x, y, rotate, 0.95));
  }
  return out.join('');
}

function bokeh(seed: number, f: Frame): string {
  const random = rng(seed * 7 + 3);
  const out: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    out.push(
      `<circle cx="${fmt(random() * f.w)}" cy="${fmt(random() * f.h)}" r="${fmt((30 + random() * 80) * f.k)}" fill="#FFFFFF" fill-opacity="${fmt(0.25 + random() * 0.3)}"/>`,
    );
  }
  return out.join('');
}

/** Headline block: lines, subline and sparkles centred on `cx` from `top`. */
function textBlock(shot: Shot, cx: number, top: number, maxW: number, k: number, maxSize: number) {
  const lines = shot.headline.split('\n');
  const widest = Math.max(...lines.map((l) => measure(fonts.brand, l.replaceAll('*', ''), 100)));
  const size = Math.min(maxSize, Math.floor((maxW / widest) * 100));
  const gap = size * 1.1;
  const head = lines.map((line, i) => centredLine(fonts.brand, line, cx, top + i * gap, size));
  const subSize = 40 * k;
  const subBaseline = top + (lines.length - 1) * gap + subSize + 44 * k;
  const subW = measure(fonts.sans, shot.subline, 100);
  const subFit = Math.min(subSize, Math.floor(((maxW + 40 * k) / subW) * 100));
  const sub = centredLine(fonts.sans, shot.subline, cx, subBaseline, subFit);
  const first = head[0];
  const nearY = top - size * 0.45;
  const sparkles = [
    sparkle(first.left - 50 * k, nearY, 18 * k, BRAND.gold),
    sparkle(first.left - 20 * k, nearY + 42 * k, 7 * k, BRAND.primary, 0.7),
    sparkle(first.left + first.width + 48 * k, nearY + 30 * k, 15 * k, BRAND.gold),
    sparkle(first.left + first.width + 24 * k, nearY - 8 * k, 6 * k, BRAND.primary, 0.7),
  ].join('');
  const svg = `
    <g filter="url(#textShadow)" fill="#8A4B12" fill-opacity="0.18" transform="translate(0 ${fmt(5 * k)})">
      ${head.map((l) => `<path d="${l.plain} ${l.accent}"/>`).join('')}
    </g>
    ${head.map((l) => `<path d="${l.plain}" fill="${BRAND.ink}"/><path d="${l.accent}" fill="url(#accentFill)"/>`).join('')}
    <path d="${sub.plain}" fill="${BRAND.inkSoft}"/>
    ${sparkles}`;
  const bottom = subBaseline + 20 * k;
  return { svg, bottom, size, width: Math.max(...head.map((l) => l.width)) };
}

/** A big crown for the VIP shot (the Shop's VIP badge, drawn larger). */
function crown(cx: number, cy: number, size: number): string {
  const w = size;
  const h = size * 0.72;
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const p = (x: number, y: number) => `${fmt(x0 + x * w)} ${fmt(y0 + y * h)}`;
  const body = `M${p(0.06, 0.28)} L${p(0.3, 0.55)} L${p(0.5, 0.12)} L${p(0.7, 0.55)} L${p(0.94, 0.28)} L${p(0.84, 0.88)} L${p(0.16, 0.88)} Z`;
  return `
    <circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(size * 0.95)}" fill="url(#gemGlow)"/>
    <path d="${body}" fill="#C98F00" transform="translate(0 ${fmt(size * 0.04)})"/>
    <path d="${body}" fill="url(#pillFill)" stroke="#FFF3C4" stroke-width="${fmt(size * 0.025)}" stroke-linejoin="round"/>
    <rect x="${fmt(x0 + w * 0.16)}" y="${fmt(y0 + h * 0.8)}" width="${fmt(w * 0.68)}" height="${fmt(h * 0.12)}" rx="${fmt(h * 0.05)}" fill="#E0A800"/>
    <circle cx="${p(0.06, 0.28).split(' ')[0]}" cy="${p(0.06, 0.28).split(' ')[1]}" r="${fmt(size * 0.06)}" fill="${BRAND.primary}"/>
    <circle cx="${p(0.5, 0.12).split(' ')[0]}" cy="${p(0.5, 0.12).split(' ')[1]}" r="${fmt(size * 0.07)}" fill="${BRAND.primary}"/>
    <circle cx="${p(0.94, 0.28).split(' ')[0]}" cy="${p(0.94, 0.28).split(' ')[1]}" r="${fmt(size * 0.06)}" fill="${BRAND.primary}"/>
    ${sparkle(cx + w * 0.5, cy - h * 0.55, size * 0.1, '#FFFFFF', 0.95)}
    ${sparkle(cx - w * 0.58, cy + h * 0.3, size * 0.08, BRAND.gold)}`;
}

/** Perk pills under the VIP cards: gold sparkle and a short label. */
function perkPills(top: number, W: number): string {
  const size = 34;
  const h = 76;
  const gapX = 22;
  const rows = [VIP_PERKS.slice(0, 3), VIP_PERKS.slice(3)];
  return rows
    .map((row, r) => {
      const widths = row.map((label) => measure(fonts.sansBold, label, size) + 96);
      const total = widths.reduce((a, b) => a + b, 0) + gapX * (row.length - 1);
      let x = (W - total) / 2;
      const y = top + r * (h + 22);
      return row
        .map((label, i) => {
          const w = widths[i];
          const pill = `<rect x="${fmt(x)}" y="${fmt(y + 5)}" width="${fmt(w)}" height="${h}" rx="${h / 2}" fill="#E6CDB1"/>
            <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${h}" rx="${h / 2}" fill="#FFFFFF"/>
            ${sparkle(x + 38, y + h / 2, 15, BRAND.gold)}
            <path d="${textPath(fonts.sansBold, label, x + 66, y + h / 2 + size * 0.36, size)}" fill="${BRAND.ink}"/>`;
          x += w + gapX;
          return pill;
        })
        .join('');
    })
    .join('');
}

async function backgroundSvg(shot: Shot, index: number, f: Frame, panels: Box[]): Promise<string> {
  const { w: W, h: H, k } = f;
  const first = panels[0];
  const last = panels[panels.length - 1];
  /** The union of the panels. */
  const screen = { x: first.x, y: first.y, w: first.w, h: last.y + last.h - first.y };
  let text;
  let textBox: Box;
  if (!f.landscape) {
    text = textBlock(shot, W / 2, 150, 960, 1, 104);
    textBox = { x: 60, y: 40, w: W - 120, h: text.bottom - 40 };
  } else {
    const cx = screen.x / 2 + 10 * k;
    const lines = shot.headline.split('\n').length;
    const blockH = (lines - 1) * 1.1 * 110 * k + 110 * k;
    const top = H / 2 - blockH / 2 + 60 * k;
    text = textBlock(shot, cx, top, Math.min(screen.x - 160 * k, 820 * k), k, 118 * k);
    textBox = {
      x: cx - text.width / 2 - 40 * k,
      y: top - 140 * k,
      w: text.width + 80 * k,
      h: text.bottom - top + 180 * k,
    };
  }
  const glowCx = screen.x + screen.w / 2;
  const glowCy = screen.y + Math.min(screen.h, H - screen.y) / 2;
  const vipPortrait = Boolean(shot.vip) && !f.landscape;
  const pillsTop = screen.y + screen.h + 70;
  const extras: Box[] = vipPortrait
    ? [
        { x: W / 2 - 170, y: text.bottom, w: 340, h: screen.y - text.bottom },
        { x: 40, y: pillsTop - 20, w: W - 80, h: 220 },
      ]
    : [];
  const fruits = await floatingFruits(index * 13 + (f.landscape ? 5 : 1), f, [
    screen,
    textBox,
    ...extras,
  ]);
  const vipArt = vipPortrait
    ? crown(W / 2, (text.bottom + screen.y) / 2 + 10, 240) + perkPills(pillsTop, W)
    : '';
  const shadows = panels
    .map(
      (p) =>
        `<rect x="${fmt(p.x)}" y="${fmt(p.y + 24 * k)}" width="${fmt(p.w)}" height="${fmt(p.h)}" rx="${fmt(44 * k)}" fill="#8A4B12" fill-opacity="0.35" filter="url(#shadow)"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>
      ${brandDefs}
      <linearGradient id="bg" x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stop-color="${BRAND.paper}"/>
        <stop offset="0.55" stop-color="${BRAND.paperAlt}"/>
        <stop offset="1" stop-color="${BRAND.peach}"/>
      </linearGradient>
      <radialGradient id="screenGlow" gradientUnits="userSpaceOnUse" cx="${fmt(glowCx)}" cy="${fmt(glowCy)}" r="${fmt(Math.max(screen.w, 700 * k) * 0.85)}">
        <stop offset="0" stop-color="${shot.glow}" stop-opacity="0.32"/>
        <stop offset="0.55" stop-color="${shot.glow}" stop-opacity="0.08"/>
        <stop offset="1" stop-color="${shot.glow}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="topGlow" gradientUnits="userSpaceOnUse" cx="${fmt(f.landscape ? screen.x / 2 : W / 2)}" cy="${fmt(f.landscape ? H / 2 : 160)}" r="${fmt(620 * k)}">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/>
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="gemGlow">
        <stop offset="0" stop-color="${BRAND.gold}" stop-opacity="0.4"/>
        <stop offset="1" stop-color="${BRAND.gold}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.6"/>
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
      <filter id="textShadow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="${fmt(6 * k)}"/></filter>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${fmt(26 * k)}"/></filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <path d="M${fmt(W * 0.28)} -40 L${fmt(W * 0.39)} -40 L${fmt(W * 0.17)} ${H} L${fmt(-W * 0.04)} ${H} Z" fill="url(#ray)" opacity="0.5"/>
    <path d="M${fmt(W * 0.7)} -40 L${fmt(W * 0.78)} -40 L${fmt(W * 1.04)} ${fmt(H * 0.83)} L${fmt(W * 0.89)} ${fmt(H * 0.83)} Z" fill="url(#ray)" opacity="0.45"/>
    <rect width="${W}" height="${H}" fill="url(#topGlow)"/>
    <rect width="${W}" height="${H}" fill="url(#screenGlow)"/>
    <g filter="url(#blur)">${bokeh(index + 1, f)}</g>
    <path d="M0 ${fmt(H * 0.885)} C ${fmt(W * 0.2)} ${fmt(H * 0.855)} ${fmt(W * 0.37)} ${fmt(H * 0.917)} ${fmt(W * 0.57)} ${fmt(H * 0.885)} S ${fmt(W * 0.89)} ${fmt(H * 0.855)} ${W} ${fmt(H * 0.875)} L${W} ${H} L0 ${H} Z" fill="${shot.glow}" fill-opacity="0.12"/>
    <path d="M0 ${fmt(H * 0.927)} C ${fmt(W * 0.24)} ${fmt(H * 0.9)} ${fmt(W * 0.43)} ${fmt(H * 0.953)} ${fmt(W * 0.65)} ${fmt(H * 0.927)} S ${fmt(W * 0.91)} ${fmt(H * 0.906)} ${W} ${fmt(H * 0.922)} L${W} ${H} L0 ${H} Z" fill="${BRAND.primary}" fill-opacity="0.08"/>
    ${fruits}
    ${text.svg}
    ${vipArt}
    ${shadows}
  </svg>`;
}

const roundedMask = (w: number, h: number, r: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" fill="#fff"/></svg>`,
  );

/** Warm rim drawn over the screen edge. */
const rim = (w: number, h: number, r: number, k: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="${fmt(3 * k)}" y="${fmt(3 * k)}" width="${fmt(w - 6 * k)}" height="${fmt(h - 6 * k)}" rx="${fmt(r - 3 * k)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.95" stroke-width="${fmt(6 * k)}"/><rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="${r}" fill="none" stroke="#D9B48C" stroke-opacity="0.9" stroke-width="${fmt(2.5 * k)}"/></svg>`,
  );

/** A panel cut from a capture, scaled, with rounded corners and the rim. */
async function panelImage(p: Panel, box: Box, radius: number, k: number): Promise<Buffer> {
  const [x0, y0, x1, y1] = p.box;
  return sharp(join(RAW_DIR, p.raw))
    .extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 })
    .resize(box.w, box.h, { kernel: 'lanczos3' })
    .ensureAlpha()
    .composite([
      { input: roundedMask(box.w, box.h, radius), blend: 'dest-in' },
      { input: rim(box.w, box.h, radius, k), blend: 'over' },
    ])
    .png()
    .toBuffer();
}

async function compose(shot: Shot, index: number, f: Frame, dir: string): Promise<void> {
  const boxes = placePanels(shot, f).map((b) => ({
    x: Math.round(b.x),
    y: Math.round(b.y),
    w: Math.round(b.w),
    h: Math.round(b.h),
  }));
  const radius = Math.round((shot.panels.length > 1 ? 40 : f.landscape ? 44 : 48) * f.k);
  const layers = await Promise.all(
    shot.panels.map(async (p, i) => ({
      input: await panelImage(p, boxes[i], radius, f.k),
      left: boxes[i].x,
      top: boxes[i].y,
    })),
  );
  const background = Buffer.from(await backgroundSvg(shot, index, f, boxes));
  const out = join(dir, shot.file);
  await sharp(background)
    .composite(layers)
    .flatten({ background: BRAND.paper })
    .removeAlpha()
    .toColourspace('srgb')
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(`wrote ${relative(ROOT, out)}`);
}

async function main(): Promise<void> {
  for (const { dir, frame } of FRAMES) {
    mkdirSync(dir, { recursive: true });
    for (const [index, shot] of SHOTS.entries()) {
      await compose(shot, index, frame, dir);
    }
  }
}

void main();
