// The Play feature graphic (1024 x 500) as an SVG layout: the Grandstander
// "Mergely" wordmark as outlines, a tagline and a pill on the left, and a jar
// of the game's real fruit art on the right with a falling cherry and a merge
// burst. Rasterized (and stripped of alpha) by generate-assets.ts.
import {
  BRAND,
  brandDefs,
  fmt,
  fonts,
  measure,
  restOn,
  rng,
  sparkle,
  spriteImage,
  fruitSprite,
  textPath,
  wordmark,
} from './storeArt';

const W = 1024;
const H = 500;

/** Jar interior (px): walls, floor and lip. */
const JAR = { left: 598, right: 980, floor: 450, top: 118, wall: 11, corner: 40 };

interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Fruit tiers and their body radius in the graphic (roughly the game's proportions). */
const R = {
  blueberry: 16,
  cherry: 20,
  strawberry: 24,
  lemon: 29,
  orange: 33,
  apple: 39,
  peach: 45,
  pineapple: 51,
  melon: 61,
  pumpkin: 75,
};

/** Resting positions, built bottom-up so every fruit sits on its neighbours or a wall. */
function pile(): { tier: number; c: Circle }[] {
  const floor = (x: number, r: number): Circle => ({ x, y: JAR.floor - r, r });
  const pumpkin = floor(JAR.left + R.pumpkin, R.pumpkin);
  const melon = floor(pumpkin.x + 2 * Math.sqrt(R.pumpkin * R.melon), R.melon);
  const pineapple = floor(melon.x + 2 * Math.sqrt(R.melon * R.pineapple) + 1, R.pineapple);
  /** Leans on the right wall and the pineapple. */
  const ox = JAR.right - R.orange;
  const orange = {
    x: ox,
    y: pineapple.y - Math.sqrt((R.pineapple + R.orange) ** 2 - (ox - pineapple.x) ** 2),
    r: R.orange,
  };
  const lx = JAR.left + R.lemon;
  const lemon = {
    x: lx,
    y: pumpkin.y - Math.sqrt((R.pumpkin + R.lemon) ** 2 - (lx - pumpkin.x) ** 2),
    r: R.lemon,
  };
  const peach = restOn(pumpkin, melon, R.peach);
  const apple = restOn(melon, pineapple, R.apple);
  const blueberry = restOn(apple, orange, R.blueberry);
  /** The merging pair: two strawberries touching on top of the pile. */
  const strawA = restOn(peach, apple, R.strawberry);
  const strawB = restOn(strawA, apple, R.strawberry);
  return [
    { tier: 9, c: pumpkin },
    { tier: 8, c: melon },
    { tier: 7, c: pineapple },
    { tier: 4, c: orange },
    { tier: 3, c: lemon },
    { tier: 6, c: peach },
    { tier: 5, c: apple },
    { tier: 0, c: blueberry },
    { tier: 2, c: strawA },
    { tier: 2, c: strawB },
  ];
}

function jarSvg(): string {
  const { left, right, floor, top, wall, corner } = JAR;
  const l = left - wall / 2;
  const r = right + wall / 2;
  const b = floor + wall / 2;
  const body = `M${l} ${top} L${l} ${b - corner} Q${l} ${b} ${l + corner} ${b} L${r - corner} ${b} Q${r} ${b} ${r} ${b - corner} L${r} ${top}`;
  return `
    <ellipse cx="${(l + r) / 2}" cy="${b + 14}" rx="${(r - l) / 2 + 20}" ry="22" fill="#8A4B12" fill-opacity="0.16" filter="url(#softShadow)"/>
    <path d="${body} Z" fill="url(#glass)"/>
    <path d="${body}" fill="none" stroke="${BRAND.jarRim}" stroke-width="${wall}" stroke-linejoin="round"/>
    <rect x="${l + 12}" y="${top + 22}" width="9" height="${fmt((b - top) * 0.5)}" rx="4.5" fill="#FFFFFF" fill-opacity="0.75"/>`;
}

/** The jar's lip, drawn over the fruit so the cherry hangs below it. */
function jarLip(): string {
  const { left, right, top, wall } = JAR;
  return `<rect x="${left - wall / 2 - 10}" y="${top - 12}" width="${right - left + wall + 20}" height="20" rx="10" fill="#B9875A"/>
    <rect x="${left - wall / 2 - 10}" y="${top - 14}" width="${right - left + wall + 20}" height="16" rx="8" fill="${BRAND.jarRim}"/>
    <rect x="${left + 4}" y="${top - 10}" width="${right - left - 40}" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.35"/>`;
}

/** Soft warm bokeh dots. */
function bokeh(seed: number): string {
  const random = rng(seed);
  const out: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    const color = i % 3 === 0 ? BRAND.primary : '#FFFFFF';
    out.push(
      `<circle cx="${fmt(random() * W)}" cy="${fmt(random() * H)}" r="${fmt(18 + random() * 46)}" fill="${color}" fill-opacity="${fmt(color === '#FFFFFF' ? 0.35 + random() * 0.25 : 0.05 + random() * 0.05)}"/>`,
    );
  }
  return out.join('');
}

/** The in-game combo badge: an orange pill with a bolt and "Combo ×3". */
function comboPill(x: number, y: number): string {
  const label = 'Combo ×3';
  const size = 22;
  const tw = measure(fonts.sansHeavy, label, size);
  const w = tw + 58;
  const h = 40;
  const bolt = `M${fmt(x + 24)} ${fmt(y + 8)} L${fmt(x + 15)} ${fmt(y + 22)} L${fmt(x + 22)} ${fmt(y + 22)} L${fmt(x + 18)} ${fmt(y + 33)} L${fmt(x + 30)} ${fmt(y + 17)} L${fmt(x + 23)} ${fmt(y + 17)} Z`;
  return `<g>
    <rect x="${fmt(x)}" y="${fmt(y + 4)}" width="${fmt(w)}" height="${h}" rx="${h / 2}" fill="${BRAND.primaryLip}"/>
    <rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${h}" rx="${h / 2}" fill="url(#orangePill)"/>
    <path d="${bolt}" fill="#FFFFFF"/>
    <path d="${textPath(fonts.sansHeavy, label, x + 40, y + h / 2 + size * 0.36, size)}" fill="#FFFFFF"/>
  </g>`;
}

export async function featureGraphicSvg(): Promise<string> {
  const fruits = pile();
  const sprites = await Promise.all(fruits.map((f) => fruitSprite(f.tier, f.c.r)));
  const cherry = await fruitSprite(1, R.cherry);
  const cherryX = 712;
  const cherryY = 160;
  const [strawA, strawB] = fruits.slice(-2).map((f) => f.c);
  const burst = { x: (strawA.x + strawB.x) / 2, y: (strawA.y + strawB.y) / 2 };
  /** The aim line runs from the cherry down to the pile. */
  const aimEnd = fruits
    .map((f) => f.c)
    .filter((c) => Math.abs(c.x - cherryX) < c.r)
    .reduce((y, c) => Math.min(y, c.y - Math.sqrt(c.r ** 2 - (c.x - cherryX) ** 2)), JAR.floor);

  // Text column.
  const textCx = 300;
  let size = 150;
  const maxWidth = 500;
  size = Math.min(size, Math.floor((maxWidth / measure(fonts.brand, 'Mergely', 100)) * 100));
  const mark = wordmark('Mergely', textCx, 236, size);
  const tagline = 'Drop, merge, grow the biggest fruit.';
  const tagSize = 29;
  const tagW = measure(fonts.sans, tagline, tagSize);
  const pillText = '11 FRUITS TO MERGE';
  const pillSize = 21;
  const pillTracking = 1.5;
  const pillTextW = measure(fonts.sansHeavy, pillText, pillSize, pillTracking);
  const pillW = pillTextW + 78;
  const pillH = 48;
  const pillX = textCx - pillW / 2;
  const pillY = 334;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    ${brandDefs}
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${BRAND.paper}"/>
      <stop offset="0.55" stop-color="${BRAND.paperAlt}"/>
      <stop offset="1" stop-color="${BRAND.peach}"/>
    </linearGradient>
    <radialGradient id="jarGlow" gradientUnits="userSpaceOnUse" cx="792" cy="270" r="360">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="warm" gradientUnits="userSpaceOnUse" cx="980" cy="520" r="520">
      <stop offset="0" stop-color="${BRAND.primary}" stop-opacity="0.22"/>
      <stop offset="1" stop-color="${BRAND.primary}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#FFF1DE" stop-opacity="0.85"/>
    </linearGradient>
    <radialGradient id="burst">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="1"/>
      <stop offset="0.45" stop-color="#FFF3C4" stop-opacity="0.8"/>
      <stop offset="1" stop-color="#FFE08A" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <path d="M600 -20 L700 -20 L560 520 L400 520 Z" fill="url(#ray)" opacity="0.6"/>
  <path d="M860 -20 L920 -20 L1060 420 L940 420 Z" fill="url(#ray)" opacity="0.5"/>
  <rect width="${W}" height="${H}" fill="url(#warm)"/>
  <rect width="${W}" height="${H}" fill="url(#jarGlow)"/>
  <g filter="url(#blur)">${bokeh(7)}</g>

  ${jarSvg()}
  <line x1="${JAR.left + 4}" y1="204" x2="${JAR.right - 4}" y2="204" stroke="#E0A47A" stroke-width="2.5" stroke-dasharray="10 8"/>
  <line x1="${cherryX}" y1="${cherryY + R.cherry + 6}" x2="${cherryX}" y2="${fmt(aimEnd - 4)}" stroke="#A88B6E" stroke-opacity="0.75" stroke-width="2.5" stroke-dasharray="7 7"/>
  ${fruits.map((f, i) => spriteImage(sprites[i], f.c.x, f.c.y)).join('\n  ')}
  <circle cx="${fmt(burst.x)}" cy="${fmt(burst.y)}" r="${R.strawberry * 2.4}" fill="none" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4"/>
  <circle cx="${fmt(burst.x)}" cy="${fmt(burst.y)}" r="${R.strawberry * 3}" fill="none" stroke="#FFE08A" stroke-opacity="0.6" stroke-width="2.5"/>
  <circle cx="${fmt(burst.x)}" cy="${fmt(burst.y)}" r="14" fill="url(#burst)"/>
  ${sparkle(burst.x, burst.y, 13, '#FFFFFF')}
  ${sparkle(burst.x - 46, burst.y - 40, 10, BRAND.gold)}
  ${sparkle(burst.x + 52, burst.y - 34, 8, BRAND.gold)}
  ${sparkle(burst.x + 10, burst.y - 62, 6, '#FFFFFF')}
  ${comboPill(burst.x - 128, burst.y - 98)}
  <rect x="${JAR.left + 12}" y="${JAR.top + 30}" width="7" height="${fmt((JAR.floor - JAR.top) * 0.42)}" rx="3.5" fill="#FFFFFF" fill-opacity="0.45"/>
  ${jarLip()}
  ${spriteImage(cherry, cherryX, cherryY)}
  ${sparkle(cherryX + 40, cherryY - 22, 10, BRAND.gold)}
  ${sparkle(cherryX - 36, cherryY + 8, 6, '#FFFFFF', 0.9)}

  ${mark.svg}
  ${sparkle(mark.left - 8, 120, 15, BRAND.gold)}
  ${sparkle(mark.left + 20, 96, 7, BRAND.primary, 0.8)}
  ${sparkle(mark.left + mark.width + 14, 214, 11, BRAND.gold)}
  <path d="${textPath(fonts.sans, tagline, textCx - tagW / 2, 298, tagSize)}" fill="${BRAND.inkSoft}"/>
  <rect x="${fmt(pillX)}" y="${pillY + 5}" width="${fmt(pillW)}" height="${pillH}" rx="${pillH / 2}" fill="#C98F00"/>
  <rect x="${fmt(pillX)}" y="${pillY}" width="${fmt(pillW)}" height="${pillH}" rx="${pillH / 2}" fill="url(#pillFill)"/>
  ${sparkle(pillX + 30, pillY + pillH / 2, 10, BRAND.ink)}
  <path d="${textPath(fonts.sansHeavy, pillText, pillX + 52, pillY + pillH / 2 + pillSize * 0.36, pillSize, pillTracking)}" fill="${BRAND.ink}"/>
</svg>`;
}
