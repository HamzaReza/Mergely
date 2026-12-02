import { withDefaults } from '@/state/migrations';
import { applyGameResult, defaultProgress, discoverTier } from '@/state/progressStore';
import { DEFAULT_SETTINGS, isLowQuality } from '@/state/settingsStore';

describe('progress reducers', () => {
  it('records a game and a new best', () => {
    const r = applyGameResult(
      { gamesPlayed: 2, bestScore: 100, bestTier: 4 },
      { score: 150, maxTier: 3 },
    );
    expect(r).toEqual({ patch: { gamesPlayed: 3, bestScore: 150, bestTier: 4 }, newRecord: true });
  });

  it('does not call a tie a record', () => {
    expect(
      applyGameResult({ gamesPlayed: 0, bestScore: 100, bestTier: 0 }, { score: 100, maxTier: 0 })
        .newRecord,
    ).toBe(false);
  });

  it('discovers a tier once', () => {
    const d = defaultProgress().discoveredTiers;
    const next = discoverTier(d, 3)!;
    expect(next[3]).toBe(true);
    expect(d[3]).toBe(false);
    expect(discoverTier(next, 3)).toBeNull();
  });
});

describe('migrations', () => {
  it('fills fields missing from an older save and keeps known ones', () => {
    const out = withDefaults({ bestScore: 999, unknown: 1 }, defaultProgress(0));
    expect(out.bestScore).toBe(999);
    expect(out.coins).toBe(100);
    expect('unknown' in out).toBe(false);
  });

  it('survives garbage', () => {
    expect(withDefaults(null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    expect(withDefaults('x', DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('quality', () => {
  it('Low when chosen, or Auto after the monitor tripped', () => {
    expect(isLowQuality({ quality: 'low', autoQualityLow: false })).toBe(true);
    expect(isLowQuality({ quality: 'auto', autoQualityLow: true })).toBe(true);
    expect(isLowQuality({ quality: 'auto', autoQualityLow: false })).toBe(false);
    expect(isLowQuality({ quality: 'high', autoQualityLow: true })).toBe(false);
  });
});
