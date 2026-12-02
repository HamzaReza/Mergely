// When to ask for a store review (spec §21). Pure.

export const REVIEW_MIN_GAMES = 10;
export const REVIEW_MIN_TIER = 9;
export const REVIEW_GAP_MS = 60 * 24 * 3600_000;
export const REVIEW_MAX_PROMPTS = 3;
/** "Never right after an ad": no prompt within this long of an ad closing. */
export const REVIEW_AFTER_AD_MS = 60_000;

export interface ReviewContext {
  now: number;
  gamesPlayed: number;
  newRecord: boolean;
  maxTier: number;
  lastPromptAt: number;
  promptCount: number;
  lastAdAt: number;
}

export function shouldAskForReview(c: ReviewContext): boolean {
  if (c.gamesPlayed < REVIEW_MIN_GAMES) return false;
  if (!c.newRecord && c.maxTier < REVIEW_MIN_TIER) return false;
  if (c.promptCount >= REVIEW_MAX_PROMPTS) return false;
  if (c.lastPromptAt > 0 && c.now - c.lastPromptAt < REVIEW_GAP_MS) return false;
  if (c.now - c.lastAdAt < REVIEW_AFTER_AD_MS) return false;
  return true;
}
