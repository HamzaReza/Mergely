import {
  ANNIHILATION_POINTS,
  BASE_WEIGHTS,
  MERGE_POINTS,
  MODE_CLASSIC,
  MODE_DAILY,
  annihilationPoints,
  createRng,
  getRngState,
  mergePoints,
  nextTier,
  nextU32,
  quantizeX,
  setRngState,
  weightsFor,
} from '../../shared/sim';

describe('scoring', () => {
  it('uses the table indexed by new tier - 1, times combo', () => {
    expect(MERGE_POINTS).toEqual([1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66]);
    expect(mergePoints(1, 1)).toBe(1);
    expect(mergePoints(5, 1)).toBe(15);
    expect(mergePoints(10, 3)).toBe(165);
  });

  it('clamps combo to 1..5', () => {
    expect(mergePoints(4, 0)).toBe(10);
    expect(mergePoints(4, 9)).toBe(50);
    expect(annihilationPoints(2)).toBe(2 * ANNIHILATION_POINTS);
    expect(annihilationPoints(8)).toBe(5 * ANNIHILATION_POINTS);
  });
});

describe('sequence', () => {
  it('only tiers 0-2 in the first 8 drops', () => {
    for (let seed = 0; seed < 200; seed++) {
      const rng = createRng(seed);
      for (let k = 0; k < 8; k++) expect(nextTier(rng, k, MODE_CLASSIC)).toBeLessThanOrEqual(2);
    }
  });

  it('matches the base weights within 1 percentage point', () => {
    const rng = createRng(99);
    const counts = [0, 0, 0, 0, 0];
    const n = 100000;
    // Drop index 10 (past the early drops, before pressure kicks in), daily = fixed weights.
    for (let i = 0; i < n; i++) counts[nextTier(rng, 10, MODE_DAILY)] += 1;
    counts.forEach((c, t) => expect(Math.abs((100 * c) / n - BASE_WEIGHTS[t])).toBeLessThan(1));
  });

  it('classic pressure shifts tier-0 weight to tier 4 every 25 drops, capped at 20', () => {
    const w = new Int32Array(5);
    weightsFor(MODE_CLASSIC, 24, w);
    expect(Array.from(w)).toEqual([30, 28, 22, 12, 8]);
    weightsFor(MODE_CLASSIC, 25, w);
    expect(Array.from(w)).toEqual([28, 28, 22, 12, 10]);
    weightsFor(MODE_CLASSIC, 1000, w);
    expect(Array.from(w)).toEqual([18, 28, 22, 12, 20]);
    weightsFor(MODE_DAILY, 1000, w);
    expect(Array.from(w)).toEqual([30, 28, 22, 12, 8]);
  });

  it('depends only on seed and drop order', () => {
    const a = createRng(5);
    const b = createRng(5);
    const seqA = Array.from({ length: 50 }, (_, k) => nextTier(a, k, MODE_CLASSIC));
    const seqB = Array.from({ length: 50 }, (_, k) => nextTier(b, k, MODE_CLASSIC));
    expect(seqA).toEqual(seqB);
  });
});

describe('rng', () => {
  it('state round-trips', () => {
    const a = createRng(123);
    nextU32(a);
    const state = getRngState(a);
    const b = createRng(0);
    setRngState(b, state);
    expect(nextU32(b)).toBe(nextU32(a));
  });

  it('returns 32-bit unsigned integers', () => {
    const r = createRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = nextU32(r);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(0xffffffff);
    }
  });
});

describe('quantizeX', () => {
  it('rounds to tenths and clamps to 0..3000', () => {
    expect(quantizeX(12.34)).toBe(123);
    expect(quantizeX(-5)).toBe(0);
    expect(quantizeX(400)).toBe(3000);
  });
});
