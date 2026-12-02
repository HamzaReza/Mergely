// The game screen's connection to the services around it: analytics,
// interstitial/rewarded ads, the daily leaderboard and the review prompt.
// Each service registers its handlers at startup (see src/services/*).

import type { Booster } from './boosters';
import type { GameInfo } from './useGameEngine';

export interface GameOverInfo {
  score: number;
  maxTier: number;
  newRecord: boolean;
  daily: boolean;
}

export type RewardedPlacement = 'REVIVE' | 'DOUBLE_COINS' | 'DAILY_GIFT_X2' | 'FREE_COINS';

export interface GameHooks {
  /** Whether a rewarded ad for this placement can be shown now. */
  rewardedAvailable: (p: RewardedPlacement) => boolean;
  /** Shows a rewarded ad; `onEarned` runs only on the earned-reward event. */
  showRewarded: (p: RewardedPlacement, onEarned: () => void) => void;
  onGameStart: (daily: boolean) => void;
  onGameOver: (info: GameOverInfo) => void;
  onBoosterUsed: (b: Booster) => void;
  onRevive: (source: 'coins' | 'ad') => void;
  onDailyFinished: (game: GameInfo | null, score: number, maxTier: number) => void;
  /** True while a full-screen ad is up (AppState then reports background). */
  adShowing: () => boolean;
  /** Runs `next` after any interstitial due on Retry/Home (never blocks). */
  beforeRetryOrHome: (next: () => void) => void;
}

const defaults: GameHooks = {
  rewardedAvailable: () => false,
  showRewarded: () => undefined,
  onGameStart: () => undefined,
  onGameOver: () => undefined,
  onBoosterUsed: () => undefined,
  onRevive: () => undefined,
  onDailyFinished: () => undefined,
  adShowing: () => false,
  beforeRetryOrHome: (next) => next(),
};

export const gameHooks: GameHooks = { ...defaults };

/** Services call this at startup to provide their part. */
export function registerGameHooks(part: Partial<GameHooks>): void {
  Object.assign(gameHooks, part);
}
