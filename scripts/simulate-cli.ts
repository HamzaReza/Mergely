/// <reference types="node" />
// Headless driver for shared/sim.
//
//   yarn sim --seed 1 --drops 200 [--mode classic|daily] [--out replay.json] [--quiet]
//   yarn sim --replay replay.json [--mode daily]
//   yarn sim --perf [--steps 1000] [--bodies 80]
//
// The random drop policy uses its own RNG (derived from the seed), separate from
// the fruit sequence, so the same seed always produces the same game.

import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import {
  CAPACITY,
  DROP_COOLDOWN_STEPS,
  JAR_W,
  MODE_CLASSIC,
  MODE_DAILY,
  OVER_NONE,
  RADII,
  createRng,
  createWorld,
  dequantizeX,
  hashHex,
  hashWorld,
  nextInt,
  nextTier,
  queueDrop,
  quantizeX,
  simulateReplay,
  stepOnce,
  validateReplay,
  writeBody,
  type Replay,
  type ReplayDrop,
} from '../shared/sim';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const OVER_NAMES = ['running', 'danger', 'cap'];

function play(seed: number, maxDrops: number, mode: number, quiet: boolean): Replay {
  const world = createWorld(seed);
  const seq = createRng(seed);
  const policy = createRng((seed ^ 0x5bd1e995) >>> 0);
  const drops: ReplayDrop[] = [];
  let nextDropStep = 0;
  // Keep simulating up to 10 s after the last drop so the pile settles.
  const tail = 1200;
  let lastDropStep = 0;
  while (world.over === OVER_NONE) {
    if (drops.length < maxDrops && world.step >= nextDropStep) {
      const xq = quantizeX(nextInt(policy, JAR_W * 10) / 10);
      const tier = nextTier(seq, drops.length, mode);
      const at = queueDrop(world, tier, dequantizeX(xq));
      drops.push([at, xq]);
      lastDropStep = at;
      nextDropStep = at + DROP_COOLDOWN_STEPS + nextInt(policy, 60);
    }
    stepOnce(world);
    if (!quiet && world.step % 100 === 0) {
      console.log(
        `step ${String(world.step).padStart(6)}  drops ${String(drops.length).padStart(3)}  ` +
          `bodies ${String(world.liveCount).padStart(2)}  score ${String(world.score).padStart(6)}  ` +
          `tier ${world.maxTierCreated}  hash ${hashHex(hashWorld(world))}`,
      );
    }
    if (drops.length >= maxDrops && world.step >= lastDropStep + tail) break;
  }
  console.log(
    `END seed=${seed} steps=${world.step} drops=${drops.length} score=${world.score} ` +
      `maxTier=${world.maxTierCreated} merges=${world.mergeCount} bodies=${world.liveCount} ` +
      `over=${OVER_NAMES[world.over]} hash=${hashHex(hashWorld(world))}`,
  );
  return { v: 1, dateKey: '2026-01-01', seed, drops, endStep: world.step };
}

function perf(steps: number, bodies: number): void {
  const world = createWorld(7);
  const rng = createRng(7);
  world.graceSteps = 1 << 30; // measure physics only; never end the game
  const topUp = () => {
    // Refill from the top so the world stays at the target body count.
    while (world.liveCount < bodies) {
      let slot = -1;
      for (let i = 0; i < CAPACITY; i++) {
        if (world.alive[i] === 0 && world.freedThisStep[i] === 0) {
          slot = i;
          break;
        }
      }
      if (slot < 0) return;
      const tier = nextInt(rng, 4);
      const r = RADII[tier];
      const x = r + nextInt(rng, Math.floor(JAR_W - 2 * r));
      writeBody(world, slot, tier, x, -nextInt(rng, 300), 0, 0);
      world.liveCount += 1;
    }
  };
  // Warm up (JIT) and fill the jar.
  for (let s = 0; s < 600; s++) {
    topUp();
    stepOnce(world);
  }
  const times = new Float64Array(steps);
  let liveSum = 0;
  for (let s = 0; s < steps; s++) {
    topUp();
    const t0 = performance.now();
    stepOnce(world);
    times[s] = performance.now() - t0;
    liveSum += world.liveCount;
  }
  const sorted = Array.from(times).sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / steps;
  const p95 = sorted[Math.floor(steps * 0.95)];
  const max = sorted[steps - 1];
  console.log(
    `PERF steps=${steps} avgBodies=${(liveSum / steps).toFixed(1)} merges=${world.mergeCount} ` +
      `mean=${mean.toFixed(4)}ms p95=${p95.toFixed(4)}ms max=${max.toFixed(4)}ms ` +
      `worstFrame(5 steps @mean)=${(mean * 5).toFixed(3)}ms`,
  );
}

function main(): void {
  const mode = arg('mode') === 'daily' ? MODE_DAILY : MODE_CLASSIC;
  if (flag('perf')) {
    perf(Number(arg('steps') ?? 1000), Number(arg('bodies') ?? 80));
    return;
  }
  const replayPath = arg('replay');
  if (replayPath) {
    const replay = JSON.parse(readFileSync(replayPath, 'utf8')) as unknown;
    const problem = validateReplay(replay);
    if (problem) {
      console.error(`INVALID replay: ${problem}`);
      process.exit(1);
    }
    const res = simulateReplay(replay as Replay, mode);
    console.log(
      `REPLAY score=${res.score} maxTier=${res.maxTier} steps=${res.steps} ` +
        `over=${OVER_NAMES[res.over]} consistent=${res.consistent} hash=${hashHex(res.hash)}`,
    );
    return;
  }
  const seed = Number(arg('seed') ?? 1) >>> 0;
  const replay = play(seed, Number(arg('drops') ?? 200), mode, flag('quiet'));
  const out = arg('out');
  if (out) {
    writeFileSync(out, JSON.stringify(replay));
    console.log(`wrote ${out} (${JSON.stringify(replay).length} bytes)`);
  }
}

main();
