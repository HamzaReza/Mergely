// Vendor-less analytics adapter: typed events, logged in development and
// dropped in production unless an adapter is installed.

import { registerGameHooks } from '@/game/gameHooks';
import { progressEvents } from '@/state/progressStore';
import { onSettingChanged } from '@/state/settingsStore';
import { logger } from '@/utils/logger';

export interface AnalyticsEvents {
  app_open: Record<string, never>;
  game_start: { daily: boolean };
  game_over: { score: number; maxTier: number; newRecord: boolean; daily: boolean };
  merge: { tier: number };
  new_tier: { tier: number };
  booster_used: { booster: string };
  revive_used: { source: 'coins' | 'ad' };
  ad_rewarded_requested: { placement: string };
  ad_rewarded_earned: { placement: string };
  ad_interstitial_shown: Record<string, never>;
  ad_load_failed: { format: string };
  shop_opened: Record<string, never>;
  iap_started: { product: string };
  iap_success: { product: string };
  iap_failed: { product: string; reason: string };
  sign_in: { result: string };
  sign_out: Record<string, never>;
  leaderboard_submit: { result: string };
  notification_prompt_result: { granted: boolean };
  daily_started: Record<string, never>;
  daily_completed: { score: number };
  streak_extended: { streak: number };
  mission_claimed: { mission: string };
  theme_unlocked: { theme: string };
  setting_changed: { key: string; value: string };
  tutorial_step: { step: string };
  review_prompt: Record<string, never>;
}

export type AnalyticsAdapter = <K extends keyof AnalyticsEvents>(
  event: K,
  params: AnalyticsEvents[K],
) => void;

let adapter: AnalyticsAdapter | null = null;

/** Install a vendor adapter (none ships in v1). */
export function setAnalyticsAdapter(a: AnalyticsAdapter | null): void {
  adapter = a;
}

export function track<K extends keyof AnalyticsEvents>(event: K, params: AnalyticsEvents[K]): void {
  if (adapter) adapter(event, params);
  else if (__DEV__) logger.debug(`[analytics] ${event}`, params);
}

let started = false;

export function initAnalytics(): void {
  if (started) return;
  started = true;
  track('app_open', {});
  progressEvents.onThemeUnlocked = (theme) => track('theme_unlocked', { theme });
  progressEvents.onMissionClaimed = (mission) => track('mission_claimed', { mission });
  progressEvents.onNewTier = (tier) => track('new_tier', { tier });
  progressEvents.onDailyStarted = (streak) => {
    track('daily_started', {});
    if (streak > 1) track('streak_extended', { streak });
  };
  onSettingChanged((key, value) => {
    if (key !== 'autoQualityLow') track('setting_changed', { key, value });
  });
  registerGameHooks({
    onGameStart: (daily) => track('game_start', { daily }),
    onGameOver: (i) =>
      track('game_over', {
        score: i.score,
        maxTier: i.maxTier,
        newRecord: i.newRecord,
        daily: i.daily,
      }),
    onBoosterUsed: (b) => track('booster_used', { booster: b }),
    onRevive: (source) => track('revive_used', { source }),
    onDailyFinished: (_g, score) => track('daily_completed', { score }),
  });
}
