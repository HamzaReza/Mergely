// Starts every background service after the first frame (never before it):
// auth, cloud save, leaderboard retries, purchases and grants, ads, and the
// game-screen hooks they provide.

import { registerGameHooks } from '@/game/gameHooks';
import { localDateKey } from '@/utils/date';

import { initAds } from './ads';
import { initAnalytics } from './analytics';
import { initAuth } from './auth';
import { initCloudSave } from './cloudSave';
import { initGrants } from './grants';
import { initIap } from './iap';
import { initLeaderboard, queueDailySubmission } from './leaderboard';
import { initNotifications } from './notifications';
import { initReview } from './review';

let started = false;

/** `openUrl` handles notification taps (mergely:// deep links). */
export function startServices(openUrl: (url: string) => void): void {
  if (started) return;
  started = true;
  initCloudSave();
  initLeaderboard();
  initGrants();
  initIap();
  initAds();
  initAuth();
  initAnalytics();
  initReview();
  initNotifications(openUrl);
  registerGameHooks({
    onDailyFinished: (info, score, tier) => queueDailySubmission(info, score, tier, localDateKey()),
  });
}
