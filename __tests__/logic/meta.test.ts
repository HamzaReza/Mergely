import {
  CAPACITY,
  JAR_H,
  MODE_CLASSIC,
  RADII,
  createWorld,
  findFreeSlot,
  hashWorld,
  reviveWorld,
  stepOnce,
  writeBody,
} from '@shared/sim';

import { ECONOMY } from '@/config/economy';
import { hammerTarget, payForBooster } from '@/game/boosters';
import { newGame, release, reroll, revive, tick } from '@/game/controller';
import {
  applyReward,
  buyWithCoins,
  claimGift,
  claimVipDaily,
  coinsForGame,
  currentStreak,
  dailyReward,
  recordDailyPlayed,
  spendCoins,
} from '@/game/economy';
import {
  applyMissionEvents,
  claimChest,
  claimMission,
  claimableCount,
  missionsFor,
  pickMissions,
} from '@/game/missions';
import { checkThemeUnlock, hueMatrix } from '@/render/themes';

const bal = { coins: 100, hammers: 0, shakes: 0, rerolls: 0 };

describe('economy', () => {
  it('coins per game: floor(score/150), cap 60, +20 record, VIP x2', () => {
    expect(coinsForGame(1499, false, false)).toBe(9);
    expect(coinsForGame(100000, false, false)).toBe(60);
    expect(coinsForGame(300, true, false)).toBe(22);
    expect(coinsForGame(300, true, true)).toBe(44);
  });

  it('never lets balances go below zero; spending fails when short', () => {
    expect(applyReward(bal, { coins: -500, hammers: -1 })).toEqual({ ...bal, coins: 0 });
    expect(spendCoins(bal, 101)).toBeNull();
    expect(spendCoins(bal, 40)?.coins).toBe(60);
    expect(buyWithCoins(bal, 100, { hammers: 3 })).toEqual({ ...bal, coins: 0, hammers: 3 });
    expect(buyWithCoins(bal, 101, { hammers: 3 })).toBeNull();
  });

  it('daily gift: once per day, cycles through 7, x2 on request', () => {
    const s = { ...bal, giftDayIndex: 6, lastGiftDate: null };
    const r = claimGift(s, '2026-12-02', 2)!;
    expect(r.reward).toEqual({ coins: 400, hammers: 4, shakes: 4, rerolls: 4 });
    expect(r.patch.giftDayIndex).toBe(7);
    expect(claimGift({ ...s, lastGiftDate: '2026-12-02' }, '2026-12-02')).toBeNull();
    expect(claimGift({ ...s, giftDayIndex: 7 }, '2026-12-03')!.reward.coins).toBe(30);
  });

  it('VIP daily bonus only for VIP, once a day', () => {
    const s = { ...bal, entitlements: { vip: true, noAds: false }, lastVipClaimDate: null };
    expect(claimVipDaily(s, 'd')!.reward).toEqual({
      coins: 100,
      hammers: 1,
      shakes: 1,
      rerolls: 1,
    });
    expect(claimVipDaily({ ...s, lastVipClaimDate: 'd' }, 'd')).toBeNull();
    expect(claimVipDaily({ ...s, entitlements: { vip: false, noAds: false } }, 'd')).toBeNull();
  });
});

describe('daily streak', () => {
  const s0 = { streak: 0, bestStreak: 0, lastDailyDate: null };
  it('counts consecutive days, resets after a missed day, no freeze', () => {
    const d1 = recordDailyPlayed(s0, '2026-12-01')!;
    const d2 = recordDailyPlayed(d1, '2026-12-02')!;
    expect(d2.streak).toBe(2);
    expect(recordDailyPlayed(d2, '2026-12-02')).toBeNull();
    const d4 = recordDailyPlayed(d2, '2026-12-04')!;
    expect(d4).toEqual({ streak: 1, bestStreak: 2, lastDailyDate: '2026-12-04' });
  });

  it('shows 0 once a day was missed; works across month and year ends', () => {
    expect(currentStreak({ streak: 5, lastDailyDate: '2026-12-01' }, '2026-12-02')).toBe(5);
    expect(currentStreak({ streak: 5, lastDailyDate: '2026-12-01' }, '2026-12-03')).toBe(0);
    expect(
      recordDailyPlayed({ streak: 3, bestStreak: 3, lastDailyDate: '2026-12-31' }, '2027-01-01')!
        .streak,
    ).toBe(4);
  });

  it('a backwards clock never extends the streak', () => {
    expect(
      recordDailyPlayed({ streak: 4, bestStreak: 4, lastDailyDate: '2026-12-05' }, '2026-12-03')!
        .streak,
    ).toBe(1);
  });

  it('reward: 60 + 2/day (cap 20), chest every 7th day', () => {
    expect(dailyReward(1)).toEqual({ reward: { coins: 62 }, chest: false });
    expect(dailyReward(30).reward.coins).toBe(80 + (ECONOMY.streakChest.coins ?? 0) * 0);
    expect(dailyReward(7).chest).toBe(true);
    expect(dailyReward(7).reward.coins).toBe(74 + (ECONOMY.streakChest.coins ?? 0));
  });
});

describe('boosters', () => {
  it('pays from stock first, then coins; 3 uses per game', () => {
    expect(payForBooster({ ...bal, hammers: 1 }, 'hammer', 0)).toEqual({
      ok: true,
      source: 'stock',
      patch: { hammers: 0 },
    });
    expect(payForBooster(bal, 'shake', 0)).toEqual({
      ok: true,
      source: 'coins',
      patch: { coins: 70 },
    });
    expect(payForBooster({ ...bal, coins: 10 }, 'reroll', 0)).toEqual({
      ok: false,
      reason: 'coins',
    });
    expect(payForBooster({ ...bal, hammers: 5 }, 'hammer', 3)).toEqual({
      ok: false,
      reason: 'limit',
    });
  });

  it('hammer hits the highest tier under the finger, nothing on empty space', () => {
    const w = createWorld(1);
    const put = (tier: number, x: number, y: number) => {
      const i = findFreeSlot(w);
      writeBody(w, i, tier, x, y, 0, 0);
      w.liveCount += 1;
      return i;
    };
    put(1, 100, 300);
    const big = put(4, 100 + RADII[1] + RADII[4] - 2, 300);
    expect(hammerTarget(w, 100 + RADII[1] - 1, 300, 4)).toBe(big);
    expect(hammerTarget(w, 280, 50, 4)).toBe(-1);
  });

  it('reroll changes the current fruit without shifting the drop sequence', () => {
    const a = newGame(MODE_CLASSIC, 5, 'x');
    const b = newGame(MODE_CLASSIC, 5, 'x');
    const before = a.current;
    expect(reroll(a)).toBe(true);
    expect(a.current).not.toBe(before);
    expect(a.next).toBe(b.next);
  });
});

describe('revive', () => {
  it('clears small fruit and the top quarter, then grants grace; same result every time', () => {
    const make = () => {
      const w = createWorld(3);
      let x = 20;
      for (let tier = 0; tier < 8; tier++) {
        const i = findFreeSlot(w);
        writeBody(w, i, tier, x, JAR_H - RADII[tier] - tier * 20, 0, 0);
        w.liveCount += 1;
        x += 30;
      }
      w.over = 1;
      return w;
    };
    const a = make();
    const b = make();
    const removed = reviveWorld(a);
    reviveWorld(b);
    expect(removed).toBe(3 + 2);
    for (let i = 0; i < CAPACITY; i++) if (a.alive[i]) expect(a.tier[i]).toBeGreaterThan(2);
    expect(a.over).toBe(0);
    expect(a.graceSteps).toBe(360);
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it('the controller allows one revive per Classic game', () => {
    const g = newGame(MODE_CLASSIC, 1, 'x');
    release(g, 150);
    for (let i = 0; i < 60; i++) stepOnce(g.world);
    g.world.over = 1;
    tick(g, 0.02);
    expect(revive(g)).toBe(true);
    g.world.over = 1;
    tick(g, 0.02);
    expect(revive(g)).toBe(false);
  });
});

describe('missions', () => {
  it('picks 3 different missions, the same for everyone on a date', () => {
    const a = pickMissions('2026-12-02');
    expect(new Set(a).size).toBe(3);
    expect(pickMissions('2026-12-02')).toEqual(a);
  });

  it('tracks progress, claims by slot, then the chest', () => {
    let m = missionsFor(
      { date: null, progress: {}, claimed: [], chestClaimed: false },
      '2026-12-02',
    );
    m = applyMissionEvents(m, {
      maxTier: 6,
      merges: 20,
      gameScore: 2000,
      combo: 4,
      gamesFinished: 3,
      dailyFinished: 1,
    });
    expect(claimableCount(m)).toBe(3);
    const ids = Object.keys(m.progress);
    let total = 0;
    for (const id of ids) {
      const r = claimMission(m, id)!;
      m = r.missions;
      total += r.coins;
    }
    expect(total).toBe(30 + 40 + 60);
    expect(claimMission(m, ids[0])).toBeNull();
    expect(claimChest(m)!.coins).toBe(100);
  });

  it('resets on a new day', () => {
    const m = missionsFor(
      { date: '2026-12-01', progress: { play_3: 2 }, claimed: [], chestClaimed: true },
      '2026-12-02',
    );
    expect(m.date).toBe('2026-12-02');
    expect(m.chestClaimed).toBe(false);
  });
});

describe('themes', () => {
  const s = { ownedThemes: ['classic'], entitlements: { vip: false }, coins: 350 };
  it('the unlock function checks eligibility itself', () => {
    expect(checkThemeUnlock(s, 'candy')).toBe('ok');
    expect(checkThemeUnlock(s, 'ocean')).toBe('not-enough-coins');
    expect(checkThemeUnlock(s, 'classic')).toBe('owned');
    expect(checkThemeUnlock(s, 'aurora')).toBe('not-for-sale');
    expect(checkThemeUnlock(s, 'gold')).toBe('not-for-sale');
    expect(checkThemeUnlock({ ...s, entitlements: { vip: true } }, 'gold')).toBe('owned');
    expect(checkThemeUnlock(s, 'nope')).toBe('not-for-sale');
  });

  it('hue rotation by 0 degrees is the identity', () => {
    const m = hueMatrix(0);
    const id = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    m.forEach((v, i) => expect(v).toBeCloseTo(id[i], 6));
  });
});
