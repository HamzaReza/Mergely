// Daily missions: 3 picked deterministically from the pool by local date.

import { createRng, nextInt, seedFromString } from '@shared/sim';

import { ECONOMY } from '@/config/economy';
import type { ProgressState } from '@/state/progressStore';

export type MissionId =
  'reach_tier_5' | 'merges_15' | 'score_1500' | 'combo_3' | 'play_3' | 'finish_daily';

/** `max`: progress is the best single value; `sum`: progress accumulates. */
export const MISSION_POOL: { id: MissionId; target: number; kind: 'max' | 'sum' }[] = [
  { id: 'reach_tier_5', target: 1, kind: 'max' },
  { id: 'merges_15', target: 15, kind: 'sum' },
  { id: 'score_1500', target: 1500, kind: 'max' },
  { id: 'combo_3', target: 3, kind: 'max' },
  { id: 'play_3', target: 3, kind: 'sum' },
  { id: 'finish_daily', target: 1, kind: 'sum' },
];

export function missionDef(id: string) {
  return MISSION_POOL.find((m) => m.id === id);
}

export function pickMissions(dateKey: string): MissionId[] {
  const rng = createRng(seedFromString('missions:' + dateKey));
  const ids = MISSION_POOL.map((m) => m.id);
  const out: MissionId[] = [];
  while (out.length < 3) {
    const id = ids.splice(nextInt(rng, ids.length), 1)[0];
    out.push(id);
  }
  return out;
}

export type Missions = ProgressState['missions'];

/** Today's missions, resetting when the local date changed. */
export function missionsFor(m: Missions, today: string): Missions {
  if (m.date === today) return m;
  const progress: Record<string, number> = {};
  for (const id of pickMissions(today)) progress[id] = 0;
  return { date: today, progress, claimed: [], chestClaimed: false };
}

export interface MissionEvents {
  maxTier?: number;
  merges?: number;
  gameScore?: number;
  combo?: number;
  gamesFinished?: number;
  dailyFinished?: number;
}

export function applyMissionEvents(m: Missions, e: MissionEvents): Missions {
  const value: Record<MissionId, number | undefined> = {
    reach_tier_5: e.maxTier !== undefined ? (e.maxTier >= 5 ? 1 : 0) : undefined,
    merges_15: e.merges,
    score_1500: e.gameScore,
    combo_3: e.combo,
    play_3: e.gamesFinished,
    finish_daily: e.dailyFinished,
  };
  const progress = { ...m.progress };
  let changed = false;
  for (const id of Object.keys(progress) as MissionId[]) {
    const v = value[id];
    const def = missionDef(id);
    if (v === undefined || !def) continue;
    const next = Math.min(
      def.target,
      def.kind === 'max' ? Math.max(progress[id], v) : progress[id] + v,
    );
    if (next !== progress[id]) {
      progress[id] = next;
      changed = true;
    }
  }
  return changed ? { ...m, progress } : m;
}

export function isComplete(m: Missions, id: string): boolean {
  const def = missionDef(id);
  return !!def && (m.progress[id] ?? 0) >= def.target;
}

export function claimableCount(m: Missions): number {
  const missions = Object.keys(m.progress).filter(
    (id) => isComplete(m, id) && !m.claimed.includes(id),
  ).length;
  const chest = m.claimed.length === 3 && !m.chestClaimed ? 1 : 0;
  return missions + chest;
}

/** Claims a finished mission; reward by its slot (30/40/60). */
export function claimMission(
  m: Missions,
  id: string,
): { missions: Missions; coins: number } | null {
  const ids = Object.keys(m.progress);
  const slot = ids.indexOf(id);
  if (slot < 0 || !isComplete(m, id) || m.claimed.includes(id)) return null;
  return {
    missions: { ...m, claimed: [...m.claimed, id] },
    coins: ECONOMY.missionRewards.coins[slot],
  };
}

export function claimChest(m: Missions): { missions: Missions; coins: number } | null {
  if (m.claimed.length < 3 || m.chestClaimed) return null;
  return { missions: { ...m, chestClaimed: true }, coins: ECONOMY.missionRewards.chestCoins };
}
