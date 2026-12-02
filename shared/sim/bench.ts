// Benchmark scenario shared by `yarn sim --perf`, the Jest perf test and the
// on-device spike: the jar is kept at a target body count of small, actively
// merging fruit (bodies that grow past tier 4 are cleared and refilled from
// the top), which is the worst case the spec budgets for: 80 bodies during
// chain merges.

import { CAPACITY, JAR_W, RADII } from './constants';
import { nextInt, type Rng } from './rng';
import { removeBody, writeBody, type World } from './world';

export const BENCH_MAX_TIER = 4;

export function benchTopUp(world: World, rng: Rng, target: number): void {
  'worklet';
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 1 && world.tier[i] > BENCH_MAX_TIER) removeBody(world, i);
  }
  while (world.liveCount < target) {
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
    writeBody(world, slot, tier, x, -nextInt(rng, 200), 0, 0);
    world.liveCount += 1;
  }
}
