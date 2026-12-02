// Every economy value lives here (spec §13).

export interface Reward {
  coins?: number;
  hammers?: number;
  shakes?: number;
  rerolls?: number;
}

export const ECONOMY = {
  startCoins: 100,
  startHammers: 2,
  startShakes: 2,
  startRerolls: 2,
  hammerCost: 40,
  shakeCost: 30,
  rerollCost: 20,
  reviveCost: 150,
  boosterUsesPerGame: 3,
  bundles: { hammers3: 100, shakes3: 80, rerolls3: 50 },
  coinsPerScore: 150,
  coinsPerGameCap: 60,
  recordBonus: 20,
  dailyChallengeCoins: 60,
  streakBonusPerDay: 2,
  streakBonusCap: 20,
  collectionRewardPerTier: 10,
  dailyGiftCycle: [
    { coins: 30 },
    { hammers: 1 },
    { coins: 40 },
    { shakes: 1 },
    { coins: 60 },
    { rerolls: 2 },
    { coins: 200, hammers: 2, shakes: 2, rerolls: 2 },
  ] as Reward[],
  missionRewards: { coins: [30, 40, 60], chestCoins: 100 },
  vipCoinMultiplier: 2,
  vipDailyCoins: 100,
  vipDailyBoosters: { hammers: 1, shakes: 1, rerolls: 1 },
  freeCoinsAdReward: 50,
  freeCoinsAdCooldownSec: 300,
  freeCoinsAdDailyMax: 5,
  themePrices: { candy: 300, ocean: 400, midnight: 500, sunset: 700, mint: 1000 } as Record<
    string,
    number
  >,
  /** Day-7 streak chest (every 7th consecutive daily): see DECISIONS. */
  streakChest: { coins: 200, hammers: 1, shakes: 1, rerolls: 1 } as Reward,
} as const;
