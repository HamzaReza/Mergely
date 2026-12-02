import * as StoreReview from 'expo-store-review';

import { registerGameHooks } from '@/game/gameHooks';
import { shouldAskForReview } from '@/game/reviewRules';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { track } from './analytics';

let started = false;

export function initReview(): void {
  if (started) return;
  started = true;
  registerGameHooks({
    onGameOver: (info) => {
      const p = useProgress.getState();
      const ok = shouldAskForReview({
        now: Date.now(),
        gamesPlayed: p.gamesPlayed,
        newRecord: info.newRecord,
        maxTier: info.maxTier,
        lastPromptAt: p.review.lastPromptAt,
        promptCount: p.review.promptCount,
        lastAdAt: Math.max(p.ads.lastInterstitialAt, p.ads.lastRewardedAt),
      });
      if (!ok) return;
      StoreReview.isAvailableAsync()
        .then(async (available) => {
          if (!available) return;
          // Recorded first, so a failing dialog never asks again too soon.
          useProgress.setState((s) => ({
            review: { lastPromptAt: Date.now(), promptCount: s.review.promptCount + 1 },
          }));
          track('review_prompt', {});
          // Shown after the game-over card has appeared.
          setTimeout(() => void StoreReview.requestReview().catch(() => undefined), 1500);
        })
        .catch((e) => logger.warn('review: failed', e));
    },
  });
}
