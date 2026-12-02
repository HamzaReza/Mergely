/// <reference types="node" />
// Renders the real game scene (renderer + physics) to a PNG in Node, using
// CanvasKit through scripts/preview/register.cjs. For reviewing the look and
// for store screenshots without a phone.
//   yarn preview:scene [out.png] [--seed N] [--drops N] [--colorblind]
import { writeFileSync } from 'node:fs';

import { EVENT_ANNIHILATE, MODE_CLASSIC, RADII, drainEvents, stepOnce } from '../shared/sim';
import { newGame, release, type GameState } from '../src/game/controller';
import { buildSceneAssets } from '../src/render/Atlas';
import { createEffects, spawnMergeEffects, stepEffects } from '../src/render/effects';
import { computeLayout } from '../src/render/layout';
import { createSceneBuffers, drawScene } from '../src/render/scene';
import { getTheme } from '../src/render/themes';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const shim = require('./preview/skia-shim.cjs') as { ready: () => Promise<any> };

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

async function main(): Promise<void> {
  const S = await shim.ready();
  // A common Android phone: 412 x 915 dp, rendered at 2.5x.
  const W = 412;
  const H = 915;
  const DPR = 2.5;
  const layout = computeLayout(W, H, { top: 36, bottom: 24, left: 0, right: 0 });
  const themeArg = process.argv.indexOf('--theme');
  const assets = buildSceneAssets(
    layout,
    getTheme(themeArg >= 0 ? process.argv[themeArg + 1] : 'classic'),
  );
  const buffers = createSceneBuffers();
  const fx = createEffects();

  // Play a seeded game with a simple "aim near similar fruit" policy so the
  // jar looks like real play, stopping before it overflows.
  const seed = arg('seed', 4);
  const drops = arg('drops', 34);
  const g: GameState = newGame(MODE_CLASSIC, seed, '2026-12-02');
  let rnd = seed;
  const rand = () => (rnd = (Math.imul(rnd, 1103515245) + 12345) >>> 0) / 0xffffffff;
  for (let d = 0; d < drops && g.world.over === 0; d++) {
    while (!release(g, 30 + rand() * 240)) stepOnce(g.world);
    for (let s = 0; s < 70; s++) stepOnce(g.world);
  }
  // Let it settle, then catch a merge mid-pop for the effects.
  for (let s = 0; s < 240; s++) stepOnce(g.world);
  drainEvents(g.world);
  release(g, 150);
  g.aimX = 205;
  for (let s = 0; s < 400 && fx.rLife.every((v) => v <= 0); s++) {
    stepOnce(g.world);
    for (const ev of drainEvents(g.world)) {
      spawnMergeEffects(fx, ev.tier, ev.x, ev.y, RADII[ev.tier], ev.points, {
        reducedMotion: false,
        lowQuality: false,
      });
      if (ev.kind === EVENT_ANNIHILATE) break;
    }
  }
  stepEffects(fx, 0.06);

  const surface = S.Surface.Make(Math.round(W * DPR), Math.round(H * DPR));
  const c = surface.getCanvas();
  c.scale(DPR, DPR);
  drawScene(c, layout, g, fx, assets, buffers, {
    colorBlind: process.argv.includes('--colorblind'),
    lowQuality: false,
    reducedMotion: false,
    desaturate: 0,
    time: 0,
    hammerMode: false,
  });
  const out =
    process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'scene-preview.png';
  writeFileSync(out, surface.makeImageSnapshot().encodeToBytes());
  console.log(
    `wrote ${out}: score ${g.world.score}, bodies ${g.world.liveCount}, best tier ${g.world.maxTierCreated}`,
  );
}

void main();
