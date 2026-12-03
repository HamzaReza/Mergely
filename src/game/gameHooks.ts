// The game screen's connection to the services around it. Event hooks fan out
// to every service that registers one (ads, analytics, review prompt,
// leaderboard); provider hooks (ads) have a single implementation.

import type { Booster } from './boosters';
import type { GameInfo } from './useGameEngine';

export interface GameOverInfo {
  score: number;
  maxTier: number;
  newRecord: boolean;
  daily: boolean;
}

export type RewardedPlacement = 'REVIVE' | 'DOUBLE_COINS' | 'DAILY_GIFT_X2' | 'FREE_COINS';

interface GameEvents {
  onGameStart: (daily: boolean) => void;
  onGameOver: (info: GameOverInfo) => void;
  onBoosterUsed: (b: Booster) => void;
  onRevive: (source: 'coins' | 'ad') => void;
  onDailyFinished: (game: GameInfo | null, score: number, maxTier: number) => void;
}

interface GameProviders {
  /** Whether a rewarded ad for this placement can be shown now. */
  rewardedAvailable: (p: RewardedPlacement) => boolean;
  /** Shows a rewarded ad; `onEarned` runs only on the earned-reward event. */
  showRewarded: (p: RewardedPlacement, onEarned: () => void) => void;
  /** True while a full-screen ad is up (AppState then reports background). */
  adShowing: () => boolean;
  /** Runs `next` after any interstitial due on Retry/Home, from game over or the pause menu (never blocks). */
  beforeRetryOrHome: (next: () => void) => void;
}

export type GameHooks = GameEvents & GameProviders;

const listeners: { [K in keyof GameEvents]: GameEvents[K][] } = {
  onGameStart: [],
  onGameOver: [],
  onBoosterUsed: [],
  onRevive: [],
  onDailyFinished: [],
};

const providers: GameProviders = {
  rewardedAvailable: () => false,
  showRewarded: () => undefined,
  adShowing: () => false,
  beforeRetryOrHome: (next) => next(),
};

function fanOut<K extends keyof GameEvents>(key: K) {
  return ((...args: Parameters<GameEvents[K]>) => {
    for (const l of listeners[key]) (l as (...a: Parameters<GameEvents[K]>) => void)(...args);
  }) as GameEvents[K];
}

export const gameHooks: GameHooks = {
  onGameStart: fanOut('onGameStart'),
  onGameOver: fanOut('onGameOver'),
  onBoosterUsed: fanOut('onBoosterUsed'),
  onRevive: fanOut('onRevive'),
  onDailyFinished: fanOut('onDailyFinished'),
  rewardedAvailable: (p) => providers.rewardedAvailable(p),
  showRewarded: (p, cb) => providers.showRewarded(p, cb),
  adShowing: () => providers.adShowing(),
  beforeRetryOrHome: (next) => providers.beforeRetryOrHome(next),
};

/** Services call this at startup: events are added, providers replace the default. */
export function registerGameHooks(part: Partial<GameHooks>): void {
  for (const key of Object.keys(listeners) as (keyof GameEvents)[]) {
    const fn = part[key];
    if (fn) (listeners[key] as unknown[]).push(fn);
  }
  for (const key of [
    'rewardedAvailable',
    'showRewarded',
    'adShowing',
    'beforeRetryOrHome',
  ] as const) {
    const fn = part[key];
    if (fn) (providers as unknown as Record<string, unknown>)[key] = fn;
  }
}
