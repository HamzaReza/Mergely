// Pure economy rules. Each returns the patch to apply to ProgressState (or
// null when nothing should change), so the store applies them atomically.

import { ECONOMY, type Reward } from '@/config/economy';
import type { ProgressState } from '@/state/progressStore';

type Balances = Pick<ProgressState, 'coins' | 'hammers' | 'shakes' | 'rerolls'>;

export function coinsForGame(score: number, newRecord: boolean, vip: boolean): number {
  const base = Math.min(Math.floor(score / ECONOMY.coinsPerScore), ECONOMY.coinsPerGameCap);
  const total = base + (newRecord ? ECONOMY.recordBonus : 0);
  return vip ? total * ECONOMY.vipCoinMultiplier : total;
}

export function scaleReward(r: Reward, k: number): Reward {
  return {
    coins: (r.coins ?? 0) * k,
    hammers: (r.hammers ?? 0) * k,
    shakes: (r.shakes ?? 0) * k,
    rerolls: (r.rerolls ?? 0) * k,
  };
}

/** Adds a reward (negative amounts allowed); balances never go below 0. */
export function applyReward(s: Balances, r: Reward): Balances {
  return {
    coins: Math.max(0, s.coins + (r.coins ?? 0)),
    hammers: Math.max(0, s.hammers + (r.hammers ?? 0)),
    shakes: Math.max(0, s.shakes + (r.shakes ?? 0)),
    rerolls: Math.max(0, s.rerolls + (r.rerolls ?? 0)),
  };
}

/** Spends coins, or null if there are not enough. */
export function spendCoins(s: Balances, amount: number): Balances | null {
  if (amount < 0 || s.coins < amount) return null;
  return { ...s, coins: s.coins - amount };
}

/** Spends coins and grants a reward in one step (shop bundles), or null. */
export function buyWithCoins(s: Balances, price: number, reward: Reward): Balances | null {
  const paid = spendCoins(s, price);
  return paid ? applyReward(paid, reward) : null;
}

// ---- Dates (YYYY-MM-DD keys) ----

function keyToDay(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function daysBetween(a: string, b: string): number {
  return keyToDay(b) - keyToDay(a);
}

// ---- Daily gift ----

export function giftAvailable(s: Pick<ProgressState, 'lastGiftDate'>, today: string): boolean {
  return s.lastGiftDate !== today;
}

export function nextGift(s: Pick<ProgressState, 'giftDayIndex'>): Reward {
  return ECONOMY.dailyGiftCycle[s.giftDayIndex % ECONOMY.dailyGiftCycle.length];
}

export function claimGift(
  s: Balances & Pick<ProgressState, 'giftDayIndex' | 'lastGiftDate'>,
  today: string,
  multiplier = 1,
): { patch: Partial<ProgressState>; reward: Reward } | null {
  if (!giftAvailable(s, today)) return null;
  const reward = scaleReward(nextGift(s), multiplier);
  return {
    reward,
    patch: { ...applyReward(s, reward), giftDayIndex: s.giftDayIndex + 1, lastGiftDate: today },
  };
}

// ---- VIP daily bonus ----

export function claimVipDaily(
  s: Balances & Pick<ProgressState, 'entitlements' | 'lastVipClaimDate'>,
  today: string,
): { patch: Partial<ProgressState>; reward: Reward } | null {
  if (!s.entitlements.vip || s.lastVipClaimDate === today) return null;
  const reward: Reward = { coins: ECONOMY.vipDailyCoins, ...ECONOMY.vipDailyBoosters };
  return { reward, patch: { ...applyReward(s, reward), lastVipClaimDate: today } };
}

// ---- Daily challenge streak (consecutive days, no freeze) ----

/** The streak as it stands today (0 if a day was missed). */
export function currentStreak(
  s: Pick<ProgressState, 'streak' | 'lastDailyDate'>,
  today: string,
): number {
  if (s.lastDailyDate === null) return 0;
  const gap = daysBetween(s.lastDailyDate, today);
  return gap === 0 || gap === 1 ? s.streak : 0;
}

/** Records today's scored daily attempt. Null if already counted today. */
export function recordDailyPlayed(
  s: Pick<ProgressState, 'streak' | 'bestStreak' | 'lastDailyDate'>,
  today: string,
): Pick<ProgressState, 'streak' | 'bestStreak' | 'lastDailyDate'> | null {
  if (s.lastDailyDate === today) return null;
  const gap = s.lastDailyDate === null ? Infinity : daysBetween(s.lastDailyDate, today);
  // A backwards clock (gap < 0) never extends or resets: it starts at 1 like a gap.
  const streak = gap === 1 ? s.streak + 1 : 1;
  return { streak, bestStreak: Math.max(s.bestStreak, streak), lastDailyDate: today };
}

/** Coins for finishing the daily, plus the day-7 chest on every 7th day. */
export function dailyReward(streak: number): { reward: Reward; chest: boolean } {
  const coins =
    ECONOMY.dailyChallengeCoins +
    Math.min(streak * ECONOMY.streakBonusPerDay, ECONOMY.streakBonusCap);
  const chest = streak > 0 && streak % 7 === 0;
  if (!chest) return { reward: { coins }, chest };
  const c = ECONOMY.streakChest;
  return {
    reward: {
      coins: coins + (c.coins ?? 0),
      hammers: c.hammers,
      shakes: c.shakes,
      rerolls: c.rerolls,
    },
    chest,
  };
}

// ---- Collection ----

export function collectionReward(tier: number): number {
  return ECONOMY.collectionRewardPerTier * (tier + 1);
}
