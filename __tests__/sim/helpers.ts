import {
  CAPACITY,
  DROP_COOLDOWN_STEPS,
  JAR_W,
  MODE_CLASSIC,
  OVER_NONE,
  createRng,
  createWorld,
  dequantizeX,
  hashWorld,
  nextInt,
  nextTier,
  queueDrop,
  quantizeX,
  stepOnce,
  type Replay,
  type ReplayDrop,
  type World,
} from '../../shared/sim';

/** Plays a seeded random-policy game, the same policy as `yarn sim`. */
export function playRandom(
  seed: number,
  maxDrops: number,
  mode = MODE_CLASSIC,
  onStep?: (w: World) => void,
): { world: World; replay: Replay } {
  const world = createWorld(seed);
  const seq = createRng(seed);
  const policy = createRng((seed ^ 0x5bd1e995) >>> 0);
  const drops: ReplayDrop[] = [];
  let nextDropStep = 0;
  let lastDropStep = 0;
  while (world.over === OVER_NONE) {
    if (drops.length < maxDrops && world.step >= nextDropStep) {
      const xq = quantizeX(nextInt(policy, JAR_W * 10) / 10);
      const at = queueDrop(world, nextTier(seq, drops.length, mode), dequantizeX(xq));
      drops.push([at, xq]);
      lastDropStep = at;
      nextDropStep = at + DROP_COOLDOWN_STEPS + nextInt(policy, 60);
    }
    stepOnce(world);
    onStep?.(world);
    if (drops.length >= maxDrops && world.step >= lastDropStep + 1200) break;
  }
  return { world, replay: { v: 1, dateKey: '2026-01-01', seed, drops, endStep: world.step } };
}

export function stepN(world: World, n: number): void {
  for (let i = 0; i < n; i++) stepOnce(world);
}

export function maxSpeed(world: World): number {
  let m = 0;
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    m = Math.max(m, Math.hypot(world.vx[i], world.vy[i]));
  }
  return m;
}

export function liveSlots(world: World): number[] {
  const out: number[] = [];
  for (let i = 0; i < CAPACITY; i++) if (world.alive[i] === 1) out.push(i);
  return out;
}

export function hashTrace(seed: number, drops: number, every = 100): number[] {
  const hashes: number[] = [];
  playRandom(seed, drops, MODE_CLASSIC, (w) => {
    if (w.step % every === 0) hashes.push(hashWorld(w));
  });
  return hashes;
}
