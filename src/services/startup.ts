// Starts every background service after the first frame (never before it):
// auth, cloud save, leaderboard retries, and the game-screen hooks they provide.

import { registerGameHooks } from '@/game/gameHooks';
import { localDateKey } from '@/utils/date';

import { initAuth } from './auth';
import { initCloudSave } from './cloudSave';
import { initLeaderboard, queueDailySubmission } from './leaderboard';

let started = false;

export function startServices(): void {
  if (started) return;
  started = true;
  initCloudSave();
  initLeaderboard();
  initAuth();
  registerGameHooks({
    onDailyFinished: (info, score, tier) => queueDailySubmission(info, score, tier, localDateKey()),
  });
}
