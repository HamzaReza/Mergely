// Starts every background service after the first frame (never before it):
// auth, cloud save, leaderboard retries, purchases and grants, ads, and the
// game-screen hooks they provide.

import { registerGameHooks } from '@/game/gameHooks';
import { localDateKey } from '@/utils/date';
import { logger } from '@/utils/logger';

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
  // Each service starts on its own: one that throws must not stop the rest
  // (a throw before initIap would leave the Shop "unavailable" and ads off).
  const services: [string, () => void][] = [
    ['cloudSave', initCloudSave],
    ['leaderboard', initLeaderboard],
    ['grants', initGrants],
    ['iap', initIap],
    ['ads', initAds],
    ['auth', initAuth],
    ['analytics', initAnalytics],
    ['review', initReview],
    ['notifications', () => initNotifications(openUrl)],
  ];
  for (const [name, init] of services) {
    try {
      init();
    } catch (e) {
      logger.warn(`startup: ${name} failed to start`, e);
    }
  }
  registerGameHooks({
    onDailyFinished: (info, score, tier) => queueDailySubmission(info, score, tier, localDateKey()),
  });
}
