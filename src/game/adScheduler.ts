// When ads may show (spec §15). Pure: the clock and state are passed in.

import { ECONOMY } from '@/config/economy';

export const ADS_START_AT_GAME = 5;
export const INTERSTITIAL_MIN_GAME = 6;
export const INTERSTITIAL_EVERY_GAMES = 3;
export const INTERSTITIAL_GAP_MS = 2 * 60_000;
export const AFTER_REWARDED_GAP_MS = 60_000;
export const FIRST_SESSION_GRACE_MS = 5 * 60_000;

export interface AdsState {
  lastInterstitialAt: number;
  lastRewardedAt: number;
  gamesSinceInterstitial: number;
  freeCoinsClaimsToday: number;
  freeCoinsDate: string | null;
  lastFreeCoinsAt: number;
}

/** Ads (consent, SDK init) start only once the player begins their 5th game. */
export function adsMayStart(gamesStartedIncludingThis: number): boolean {
  return gamesStartedIncludingThis >= ADS_START_AT_GAME;
}

export interface InterstitialContext {
  now: number;
  /** Games finished so far, including the one that just ended. */
  gamesPlayed: number;
  sessionCount: number;
  sessionStartedAt: number;
  daily: boolean;
  noAds: boolean;
  vip: boolean;
  ads: Pick<AdsState, 'lastInterstitialAt' | 'lastRewardedAt' | 'gamesSinceInterstitial'>;
}

/** Interstitial on Retry or Home after a Classic game over, only when every rule holds. */
export function canShowInterstitial(c: InterstitialContext): boolean {
  if (c.noAds || c.vip || c.daily) return false;
  if (c.gamesPlayed < INTERSTITIAL_MIN_GAME) return false;
  if (c.ads.gamesSinceInterstitial < INTERSTITIAL_EVERY_GAMES) return false;
  if (c.now - c.ads.lastInterstitialAt < INTERSTITIAL_GAP_MS) return false;
  if (c.now - c.ads.lastRewardedAt < AFTER_REWARDED_GAP_MS) return false;
  if (c.sessionCount <= 1 && c.now - c.sessionStartedAt < FIRST_SESSION_GRACE_MS) return false;
  return true;
}

export type FreeCoinsCheck =
  | { ok: true }
  | { ok: false; reason: 'cooldown'; waitMs: number }
  | { ok: false; reason: 'daily-max' };

/** Free coins: 5 min cooldown, at most 5 a day (local date). */
export function checkFreeCoins(a: AdsState, now: number, today: string): FreeCoinsCheck {
  const claims = a.freeCoinsDate === today ? a.freeCoinsClaimsToday : 0;
  if (claims >= ECONOMY.freeCoinsAdDailyMax) return { ok: false, reason: 'daily-max' };
  const wait = a.lastFreeCoinsAt + ECONOMY.freeCoinsAdCooldownSec * 1000 - now;
  if (wait > 0) return { ok: false, reason: 'cooldown', waitMs: wait };
  return { ok: true };
}

export function recordFreeCoins(a: AdsState, now: number, today: string): AdsState {
  const claims = a.freeCoinsDate === today ? a.freeCoinsClaimsToday : 0;
  return { ...a, freeCoinsClaimsToday: claims + 1, freeCoinsDate: today, lastFreeCoinsAt: now };
}

export function recordInterstitial(a: AdsState, now: number): AdsState {
  return { ...a, lastInterstitialAt: now, gamesSinceInterstitial: 0 };
}

export function recordRewarded(a: AdsState, now: number): AdsState {
  return { ...a, lastRewardedAt: now };
}

export function recordGameFinished(a: AdsState): AdsState {
  return { ...a, gamesSinceInterstitial: a.gamesSinceInterstitial + 1 };
}
