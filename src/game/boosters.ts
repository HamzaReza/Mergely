// Boosters (Classic only). Paid from owned stock first, then coins; at most
// 3 uses of each per game. No ad option: they change difficulty.

import { CAPACITY, type World } from '@shared/sim';

import { ECONOMY } from '@/config/economy';
import type { ProgressState } from '@/state/progressStore';

export type Booster = 'hammer' | 'shake' | 'reroll';
export const BOOSTERS: Booster[] = ['hammer', 'shake', 'reroll'];

const STOCK: Record<Booster, 'hammers' | 'shakes' | 'rerolls'> = {
  hammer: 'hammers',
  shake: 'shakes',
  reroll: 'rerolls',
};

export function boosterCost(b: Booster): number {
  return b === 'hammer'
    ? ECONOMY.hammerCost
    : b === 'shake'
      ? ECONOMY.shakeCost
      : ECONOMY.rerollCost;
}

export function stockOf(
  s: Pick<ProgressState, 'hammers' | 'shakes' | 'rerolls'>,
  b: Booster,
): number {
  return s[STOCK[b]];
}

export type PayResult =
  | { ok: true; source: 'stock' | 'coins'; patch: Partial<ProgressState> }
  | { ok: false; reason: 'limit' | 'coins' };

/** Pays for one use: stock first, then coins. */
export function payForBooster(
  s: Pick<ProgressState, 'coins' | 'hammers' | 'shakes' | 'rerolls'>,
  b: Booster,
  usedThisGame: number,
): PayResult {
  if (usedThisGame >= ECONOMY.boosterUsesPerGame) return { ok: false, reason: 'limit' };
  const key = STOCK[b];
  if (s[key] > 0) return { ok: true, source: 'stock', patch: { [key]: s[key] - 1 } };
  const cost = boosterCost(b);
  if (s.coins >= cost) return { ok: true, source: 'coins', patch: { coins: s.coins - cost } };
  return { ok: false, reason: 'coins' };
}

/**
 * Hammer target at world point (x, y): any body whose circle plus `slop`
 * contains the point, preferring the highest tier, then the lowest slot.
 * Taps on empty space return -1.
 */
export function hammerTarget(world: World, x: number, y: number, slop: number): number {
  'worklet';
  let best = -1;
  for (let i = 0; i < CAPACITY; i++) {
    if (world.alive[i] === 0) continue;
    const dx = world.x[i] - x;
    const dy = world.y[i] - y;
    const reach = world.r[i] + slop;
    if (dx * dx + dy * dy > reach * reach) continue;
    if (best < 0 || world.tier[i] > world.tier[best]) best = i;
  }
  return best;
}
