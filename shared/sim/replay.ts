// Replays: the input record of one game, enough to re-simulate it exactly.
// Used by the verified daily leaderboard (the server re-runs the replay).

import { DROP_COOLDOWN_STEPS, JAR_W, OVER_NONE } from './constants';
import { hashWorld } from './hash';
import { createRng, seedFromString } from './rng';
import { MODE_DAILY, nextTier } from './sequence';
import { stepOnce } from './step';
import { createWorld, queueDrop } from './world';

export const REPLAY_VERSION = 1;
export const MAX_DROPS = 300;
/** x is stored as an integer in tenths of a unit, 0..3000. */
export const X_QUANT_SCALE = 10;
export const X_QUANT_MAX = JAR_W * X_QUANT_SCALE;
/** Hard cap on simulated steps: 30 minutes of play. */
export const MAX_REPLAY_STEPS = 216000;

/** [stepIndex, xQuantized] */
export type ReplayDrop = [number, number];

export interface Replay {
  v: 1;
  dateKey: string;
  seed: number;
  drops: ReplayDrop[];
  /** Step at which the game ended (game over or the player left). */
  endStep: number;
}

export function quantizeX(x: number): number {
  'worklet';
  const q = Math.floor(x * X_QUANT_SCALE + 0.5);
  return Math.min(Math.max(q, 0), X_QUANT_MAX);
}

export function dequantizeX(q: number): number {
  'worklet';
  return q / X_QUANT_SCALE;
}

/** Seed of the daily challenge for a UTC date key (YYYY-MM-DD). */
export function dailySeed(dateKey: string): number {
  'worklet';
  return seedFromString('mergely-daily:' + dateKey);
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v);
}

/** Returns null if the replay is well-formed, otherwise a short reason. */
export function validateReplay(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return 'not-object';
  const r = input as Record<string, unknown>;
  if (r.v !== REPLAY_VERSION) return 'version';
  if (typeof r.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.dateKey)) return 'dateKey';
  if (!isInt(r.seed) || r.seed < 0 || r.seed > 0xffffffff) return 'seed';
  if (!isInt(r.endStep) || r.endStep < 0 || r.endStep > MAX_REPLAY_STEPS) return 'endStep';
  if (!Array.isArray(r.drops) || r.drops.length > MAX_DROPS) return 'drops';
  let prev = -DROP_COOLDOWN_STEPS;
  for (let k = 0; k < r.drops.length; k++) {
    const d = r.drops[k] as unknown;
    if (!Array.isArray(d) || d.length !== 2) return 'drop-shape';
    const [step, xq] = d as unknown[];
    if (!isInt(step) || !isInt(xq)) return 'drop-type';
    if (xq < 0 || xq > X_QUANT_MAX) return 'drop-x';
    if (step - prev < DROP_COOLDOWN_STEPS) return 'drop-cooldown';
    if (step > r.endStep) return 'drop-after-end';
    prev = step;
  }
  return null;
}

export interface ReplayResult {
  score: number;
  maxTier: number;
  hash: number;
  steps: number;
  over: number;
  /** False if a drop came after the game had already ended. */
  consistent: boolean;
}

/**
 * Re-simulates a validated replay from scratch. Budgeted in steps, never
 * wall-clock time, so the result is the same on every machine.
 */
export function simulateReplay(replay: Replay, mode: number = MODE_DAILY): ReplayResult {
  const world = createWorld(replay.seed);
  const rng = createRng(replay.seed);
  const end = Math.min(replay.endStep, MAX_REPLAY_STEPS);
  let consistent = true;
  for (let k = 0; k < replay.drops.length; k++) {
    const [stepIndex, xq] = replay.drops[k];
    while (world.step < stepIndex && world.over === OVER_NONE) stepOnce(world);
    if (world.over !== OVER_NONE) {
      consistent = false;
      break;
    }
    queueDrop(world, nextTier(rng, k, mode), dequantizeX(xq));
  }
  while (world.step < end && world.over === OVER_NONE) stepOnce(world);
  return {
    score: world.score,
    maxTier: world.maxTierCreated,
    hash: hashWorld(world),
    steps: world.step,
    over: world.over,
    consistent,
  };
}
