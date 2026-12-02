// Which fruit drops next. Depends only on the seeded RNG and the drop index,
// never on physics. Call nextTier exactly once per drop, in order.

import { nextInt, type Rng } from './rng';

export const MODE_CLASSIC = 0;
export const MODE_DAILY = 1;

/** Base weights for tiers 0..4. */
export const BASE_WEIGHTS = [30, 28, 22, 12, 8];
/** The first drops only use tiers 0..2. */
export const EARLY_DROPS = 8;
export const EARLY_MAX_TIER = 2;
/** Classic pressure: every 25 drops tier-4 weight +2 and tier-0 weight -2. */
export const PRESSURE_INTERVAL = 25;
export const PRESSURE_STEP = 2;
export const PRESSURE_TIER4_CAP = 20;

/** Writes the five weights for this drop into out. */
export function weightsFor(mode: number, dropIndex: number, out: Int32Array): void {
  'worklet';
  out[0] = BASE_WEIGHTS[0];
  out[1] = BASE_WEIGHTS[1];
  out[2] = BASE_WEIGHTS[2];
  out[3] = BASE_WEIGHTS[3];
  out[4] = BASE_WEIGHTS[4];
  if (mode === MODE_CLASSIC) {
    const level = Math.floor(dropIndex / PRESSURE_INTERVAL);
    const w4 = Math.min(BASE_WEIGHTS[4] + level * PRESSURE_STEP, PRESSURE_TIER4_CAP);
    const shift = w4 - BASE_WEIGHTS[4];
    out[4] = w4;
    out[0] = BASE_WEIGHTS[0] - shift;
  }
  if (dropIndex < EARLY_DROPS) {
    for (let t = EARLY_MAX_TIER + 1; t < 5; t++) out[t] = 0;
  }
}

export function nextTier(rng: Rng, dropIndex: number, mode: number): number {
  'worklet';
  // Allocated per drop (rare) instead of shared module state, so the worklet
  // closure captures nothing mutable.
  const w = new Int32Array(5);
  weightsFor(mode, dropIndex, w);
  const total = w[0] + w[1] + w[2] + w[3] + w[4];
  let roll = nextInt(rng, total);
  for (let t = 0; t < 5; t++) {
    if (roll < w[t]) return t;
    roll -= w[t];
  }
  return 0;
}
