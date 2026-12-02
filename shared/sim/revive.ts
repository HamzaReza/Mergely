// Revive (Classic, once per game): clears every body of tier <= 2 plus the
// top-most 25% of the rest by height, then grants 3 s of danger-line grace.
// Deterministic, so it works the same wherever it runs.

import { CAPACITY, OVER_NONE } from './constants';
import { killBody, type World } from './world';

export const REVIVE_MAX_SMALL_TIER = 2;
export const REVIVE_GRACE_STEPS = 360;

/** Returns how many bodies were removed. */
export function reviveWorld(world: World): number {
  'worklet';
  let removed = 0;
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 1 && world.tier[i] <= REVIVE_MAX_SMALL_TIER) {
      killBody(world, i);
      removed += 1;
    }
  }
  // Remaining bodies sorted by top edge (y - r), highest first; ties by slot.
  const order: number[] = [];
  for (let i = 0; i < CAPACITY; i++) if (world.alive[i] === 1) order.push(i);
  order.sort((a, b) => {
    const ta = world.y[a] - world.r[a];
    const tb = world.y[b] - world.r[b];
    return ta !== tb ? ta - tb : a - b;
  });
  const extra = Math.floor((order.length + 3) / 4);
  for (let k = 0; k < extra; k++) {
    killBody(world, order[k]);
    removed += 1;
  }
  for (let i = 0; i < CAPACITY; i++) {
    world.aboveLineTime[i] = 0;
    if (world.alive[i] === 1) {
      world.asleep[i] = 0;
      world.restTime[i] = 0;
    }
  }
  world.over = OVER_NONE;
  world.graceSteps = REVIVE_GRACE_STEPS;
  world.dangerSteps = 0;
  world.combo = 0;
  return removed;
}
