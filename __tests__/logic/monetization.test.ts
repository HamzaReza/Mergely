import {
  adsMayStart,
  canShowInterstitial,
  checkFreeCoins,
  recordFreeCoins,
  recordInterstitial,
  type InterstitialContext,
} from '@/game/adScheduler';
import { applyGrant, grantForProduct } from '@/game/fulfillment';
import { gameHooks, registerGameHooks } from '@/game/gameHooks';
import { productFromStoreId } from '@shared/products';

const MIN = 60_000;
const base: InterstitialContext = {
  now: 100 * MIN,
  gamesPlayed: 8,
  sessionCount: 3,
  sessionStartedAt: 0,
  daily: false,
  noAds: false,
  vip: false,
  ads: { lastInterstitialAt: 0, lastRewardedAt: 0, gamesSinceInterstitial: 3 },
};

describe('interstitial rules', () => {
  it('shows when every rule holds', () => {
    expect(canShowInterstitial(base)).toBe(true);
  });

  it.each<[string, Partial<InterstitialContext>]>([
    ['before the 6th game', { gamesPlayed: 5 }],
    ['fewer than 3 games since the last one', { ads: { ...base.ads, gamesSinceInterstitial: 2 } }],
    [
      'within 2 minutes of the last one',
      { ads: { ...base.ads, lastInterstitialAt: 100 * MIN - 119_000 } },
    ],
    [
      'within 1 minute of a rewarded ad',
      { ads: { ...base.ads, lastRewardedAt: 100 * MIN - 59_000 } },
    ],
    [
      'in the first 5 minutes of the first session',
      { sessionCount: 1, sessionStartedAt: 100 * MIN - 4 * MIN },
    ],
    ['for Remove Ads owners', { noAds: true }],
    ['for VIP', { vip: true }],
    ['after a daily challenge', { daily: true }],
  ])('not %s', (_, over) => {
    expect(canShowInterstitial({ ...base, ...over })).toBe(false);
  });

  it('after the first 5 minutes of the first session it may show', () => {
    expect(
      canShowInterstitial({ ...base, sessionCount: 1, sessionStartedAt: 100 * MIN - 6 * MIN }),
    ).toBe(true);
  });

  it('resets the game counter after showing', () => {
    const a = recordInterstitial(
      { ...base.ads, freeCoinsClaimsToday: 0, freeCoinsDate: null, lastFreeCoinsAt: 0 },
      5,
    );
    expect([a.gamesSinceInterstitial, a.lastInterstitialAt]).toEqual([0, 5]);
  });

  it('ads start at the 5th game, not before', () => {
    expect(adsMayStart(4)).toBe(false);
    expect(adsMayStart(5)).toBe(true);
  });
});

describe('free coins', () => {
  const a0 = {
    lastInterstitialAt: 0,
    lastRewardedAt: 0,
    gamesSinceInterstitial: 0,
    freeCoinsClaimsToday: 0,
    freeCoinsDate: null,
    lastFreeCoinsAt: 0,
  };
  it('5 minute cooldown and at most 5 a day, reset by date', () => {
    let a = recordFreeCoins(a0, 1_000_000, 'd1');
    expect(checkFreeCoins(a, 1_000_000 + 299_000, 'd1')).toMatchObject({
      ok: false,
      reason: 'cooldown',
    });
    expect(checkFreeCoins(a, 1_000_000 + 300_000, 'd1')).toEqual({ ok: true });
    for (let k = 0; k < 4; k++) a = recordFreeCoins(a, 2_000_000 + k * 400_000, 'd1');
    expect(checkFreeCoins(a, 9_000_000, 'd1')).toEqual({ ok: false, reason: 'daily-max' });
    expect(checkFreeCoins(a, 9_000_000, 'd2')).toEqual({ ok: true });
  });
});

describe('fulfilment', () => {
  const s = {
    coins: 100,
    hammers: 0,
    shakes: 0,
    rerolls: 0,
    ownedThemes: ['classic'],
    processedTransactions: [],
    starterPackPurchased: false,
  };

  it('applies a purchase once per transaction id', () => {
    const patch = applyGrant(s, 'GPA.1', grantForProduct('coins_1500')!)!;
    expect(patch.coins).toBe(1600);
    expect(
      applyGrant({ ...s, ...patch } as typeof s, 'GPA.1', grantForProduct('coins_1500')!),
    ).toBeNull();
  });

  it('the starter pack grants boosters and the Aurora theme', () => {
    const patch = applyGrant(s, 'GPA.2', grantForProduct('starter_pack')!)!;
    expect(patch).toMatchObject({
      coins: 1600,
      hammers: 5,
      shakes: 5,
      rerolls: 5,
      starterPackPurchased: true,
    });
    expect(patch.ownedThemes).toContain('aurora');
  });

  it('refunds subtract (from negative or positive amounts) and never go below zero', () => {
    expect(
      applyGrant(s, 'r1', { productId: 'coins_4000', kind: 'refund', coins: -4000 })!.coins,
    ).toBe(0);
    expect(
      applyGrant({ ...s, coins: 5000 }, 'r2', {
        productId: 'coins_4000',
        kind: 'refund',
        coins: 4000,
      })!.coins,
    ).toBe(1000);
  });

  it('keeps the last 200 transaction ids', () => {
    const many = { ...s, processedTransactions: Array.from({ length: 200 }, (_, i) => `t${i}`) };
    const p = applyGrant(many, 'new', grantForProduct('coins_500')!)!;
    expect(p.processedTransactions).toHaveLength(200);
    expect(p.processedTransactions!.at(-1)).toBe('new');
  });

  it("maps store ids to products (RevenueCat drops what follows ':')", () => {
    expect(productFromStoreId('coins_500:buy')?.id).toBe('coins_500');
    expect(productFromStoreId('vip_monthly:monthly')?.id).toBe('vip_monthly');
    expect(productFromStoreId('nope')).toBeNull();
    expect(grantForProduct('nope')).toBeNull();
  });
});

describe('game hooks', () => {
  it('fan out events to every service; providers replace the default', () => {
    const a = jest.fn();
    const b = jest.fn();
    registerGameHooks({ onGameStart: a });
    registerGameHooks({ onGameStart: b, adShowing: () => true });
    gameHooks.onGameStart(true);
    expect(a).toHaveBeenCalledWith(true);
    expect(b).toHaveBeenCalledWith(true);
    expect(gameHooks.adShowing()).toBe(true);
    const next = jest.fn();
    gameHooks.beforeRetryOrHome(next);
    expect(next).toHaveBeenCalled();
  });
});
