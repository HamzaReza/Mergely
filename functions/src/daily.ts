// submitDailyScore: re-simulates the player's replay with the same shared sim
// code the app runs, and writes leaderboards/{dateKey}/entries/{uid} only when
// the recomputed score matches the claim. Budgeted in steps, not wall-clock.

import { FnError } from './errors';
import { MODE_DAILY, dailySeed, simulateReplay, validateReplay, type Replay } from './sim';

export const MAX_PAYLOAD_BYTES = 20_000;
export const MAX_SUBMISSIONS_PER_DAY = 5;

export interface LeaderboardEntry {
  uid: string;
  score: number;
  tier: number;
  displayName: string;
  region: string;
  verified: true;
}

export interface DailyStore {
  /** Atomically counts this submission; returns the count including it. */
  countSubmission(uid: string, dateKey: string): Promise<number>;
  getEntry(dateKey: string, uid: string): Promise<{ score: number } | null>;
  setEntry(dateKey: string, uid: string, entry: LeaderboardEntry): Promise<void>;
}

export interface Caller {
  uid: string;
  name?: string | null;
}

/** "Hamza Reza" -> "Hamza R."; never more than the first name and an initial. */
export function displayNameFrom(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Player';
  const first = parts[0].slice(0, 20);
  const last = parts.length > 1 ? `${parts[parts.length - 1][0].toUpperCase()}.` : '';
  return last ? `${first} ${last}` : first;
}

function utcKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export async function submitDailyScore(
  store: DailyStore,
  caller: Caller | null,
  data: unknown,
  now: number,
): Promise<{ verified: boolean; score: number }> {
  if (!caller) throw new FnError('unauthenticated', 'Sign in to submit.');
  const body = (data ?? {}) as { replay?: unknown; claimedScore?: unknown; region?: unknown };
  if (JSON.stringify(body).length > MAX_PAYLOAD_BYTES)
    throw new FnError('invalid-argument', 'Payload too large.');
  const problem = validateReplay(body.replay);
  if (problem) throw new FnError('invalid-argument', `Bad replay: ${problem}`);
  const replay = body.replay as Replay;
  if (
    typeof body.claimedScore !== 'number' ||
    !Number.isInteger(body.claimedScore) ||
    body.claimedScore < 0
  ) {
    throw new FnError('invalid-argument', 'Bad score.');
  }
  // dateKey must be today (UTC) +/- one day, and the seed must be that day's.
  const allowed = [utcKey(now - 86_400_000), utcKey(now), utcKey(now + 86_400_000)];
  if (!allowed.includes(replay.dateKey)) throw new FnError('failed-precondition', 'Wrong date.');
  if (replay.seed !== dailySeed(replay.dateKey))
    throw new FnError('invalid-argument', 'Wrong seed.');

  const count = await store.countSubmission(caller.uid, replay.dateKey);
  if (count > MAX_SUBMISSIONS_PER_DAY)
    throw new FnError('resource-exhausted', 'Too many submissions today.');

  const result = simulateReplay(replay, MODE_DAILY);
  if (!result.consistent || result.score !== body.claimedScore)
    return { verified: false, score: result.score };

  const region =
    typeof body.region === 'string' && /^[A-Z]{2}$/.test(body.region) ? body.region : '';
  const existing = await store.getEntry(replay.dateKey, caller.uid);
  if (!existing || result.score > existing.score) {
    await store.setEntry(replay.dateKey, caller.uid, {
      uid: caller.uid,
      score: result.score,
      tier: result.maxTier,
      displayName: displayNameFrom(caller.name),
      region,
      verified: true,
    });
  }
  return { verified: true, score: result.score };
}
