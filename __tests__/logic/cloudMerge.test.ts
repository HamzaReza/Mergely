import { mergeSaves, toCloud, type CloudSave, type LocalSave } from '@/game/cloudMerge';
import { defaultProgress } from '@/state/progressStore';

const NOW = 1_800_000_000_000;

function local(over: Partial<LocalSave> = {}): LocalSave {
  return { ...defaultProgress(0), ...over };
}

function remote(over: Partial<CloudSave> = {}): CloudSave {
  return { ...toCloud(local()), ...over };
}

function merged(l: LocalSave, r: CloudSave | null, uid = 'u1') {
  const res = mergeSaves(l, r, uid, NOW);
  if (res.kind !== 'merged') throw new Error('expected merged');
  return res;
}

describe('cloud save merge', () => {
  it('first sign-in with no server save pushes local and records the baseline', () => {
    const res = merged(local({ coins: 250 }), null);
    expect(res.push.coins).toBe(250);
    expect(res.patch.sync).toEqual({
      accountUid: 'u1',
      lastSyncedBalances: { coins: 250, hammers: 2, shakes: 2, rerolls: 2 },
      lastSyncAt: NOW,
    });
  });

  it('balances without a baseline for this account: the higher value, never the sum', () => {
    const res = merged(local({ coins: 300, hammers: 1 }), remote({ coins: 500, hammers: 0 }));
    expect(res.push.coins).toBe(500);
    expect(res.push.hammers).toBe(1);
  });

  it('balances with a baseline: server + local change since the last sync', () => {
    const l = local({
      coins: 180, // spent 20 since the sync at 200
      hammers: 5, // gained 3
      sync: {
        accountUid: 'u1',
        lastSyncedBalances: { coins: 200, hammers: 2, shakes: 2, rerolls: 2 },
        lastSyncAt: 1,
      },
    });
    const res = merged(l, remote({ coins: 1200, hammers: 2 })); // another device bought 1000
    expect(res.push.coins).toBe(1180);
    expect(res.push.hammers).toBe(5);
  });

  it("a baseline from another account doesn't count", () => {
    const l = local({
      coins: 50,
      sync: {
        accountUid: 'other',
        lastSyncedBalances: { coins: 500, hammers: 0, shakes: 0, rerolls: 0 },
        lastSyncAt: 1,
      },
    });
    expect(merged(l, remote({ coins: 40 })).push.coins).toBe(50);
  });

  it('balances never go below zero', () => {
    const l = local({
      coins: 0,
      sync: {
        accountUid: 'u1',
        lastSyncedBalances: { coins: 900, hammers: 2, shakes: 2, rerolls: 2 },
        lastSyncAt: 1,
      },
    });
    expect(merged(l, remote({ coins: 100 })).push.coins).toBe(0);
  });

  it('records: highest best, OR of discoveries, max streaks, unions', () => {
    const l = local({
      bestScore: 900,
      bestTier: 7,
      discoveredTiers: [true, false, true, false, false, false, false, false, false, false, false],
      streak: 2,
      bestStreak: 9,
      ownedThemes: ['classic', 'candy'],
      processedTransactions: ['a', 'b'],
    });
    const r = remote({
      bestScore: 1500,
      bestTier: 5,
      discoveredTiers: [false, true, false, false, false, false, false, false, false, false, true],
      streak: 4,
      bestStreak: 4,
      ownedThemes: ['classic', 'ocean'],
      processedTransactions: ['b', 'c'],
    });
    const p = merged(l, r).push;
    expect([p.bestScore, p.bestTier, p.streak, p.bestStreak]).toEqual([1500, 7, 4, 9]);
    expect(p.discoveredTiers.slice(0, 3).concat(p.discoveredTiers[10])).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(p.ownedThemes.sort()).toEqual(['candy', 'classic', 'ocean']);
    expect(p.processedTransactions.sort()).toEqual(['a', 'b', 'c']);
  });

  it('daily history: per date prefer verified, else the higher score', () => {
    const l = local({
      dailyHistory: {
        d1: { score: 900, tier: 5, verified: false },
        d2: { score: 100, tier: 2, verified: false },
      },
    });
    const r = remote({
      dailyHistory: {
        d1: { score: 500, tier: 4, verified: true },
        d2: { score: 300, tier: 3, verified: false },
      },
    });
    const h = merged(l, r).push.dailyHistory;
    expect(h.d1.score).toBe(500);
    expect(h.d2.score).toBe(300);
  });

  it('never overwrites a save written by a newer schema version', () => {
    expect(mergeSaves(local(), remote({ v: 99 }), 'u1', NOW)).toEqual({ kind: 'newer-schema' });
  });

  it('caps processed transactions at the last 200', () => {
    const many = Array.from({ length: 250 }, (_, i) => `t${i}`);
    expect(
      merged(local({ processedTransactions: many }), remote()).push.processedTransactions,
    ).toHaveLength(200);
  });
});
