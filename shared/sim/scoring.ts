import { COMBO_CAP } from './constants';

/** Points for creating a body of tier t by merge, indexed by (t - 1). */
export const MERGE_POINTS = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66];
/** Points for two tier-10 bodies vanishing, before the combo multiplier. */
export const ANNIHILATION_POINTS = 500;

export function mergePoints(newTier: number, combo: number): number {
  'worklet';
  const c = combo < 1 ? 1 : combo > COMBO_CAP ? COMBO_CAP : combo;
  return MERGE_POINTS[newTier - 1] * c;
}

export function annihilationPoints(combo: number): number {
  'worklet';
  const c = combo < 1 ? 1 : combo > COMBO_CAP ? COMBO_CAP : combo;
  return ANNIHILATION_POINTS * c;
}
