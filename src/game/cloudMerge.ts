// Cloud save merge (pure). Rules (spec §20.3):
//  - highest bestScore / bestTier / gamesPlayed; OR of discoveredTiers;
//  - max of streaks; unions of owned themes and processed transactions;
//  - daily history: per date, prefer a verified entry, else the higher score;
//  - balances = server value + local change since the last sync; with no
//    baseline for this account, the higher value. Never summed;
//  - never overwrite a save written by a newer schema version.

import { PROGRESS_VERSION } from '@/state/migrations';
import type { ProgressState } from '@/state/progressStore';

export const BALANCE_KEYS = ['coins', 'hammers', 'shakes', 'rerolls'] as const;
export type Balances = Record<(typeof BALANCE_KEYS)[number], number>;
export const MAX_TRANSACTIONS = 200;

/** The fields stored in users/{uid} (validated by firestore.rules). */
export interface CloudSave {
  v: number;
  bestScore: number;
  bestTier: number;
  gamesPlayed: number;
  discoveredTiers: boolean[];
  coins: number;
  hammers: number;
  shakes: number;
  rerolls: number;
  streak: number;
  bestStreak: number;
  lastDailyDate: string | null;
  dailyHistory: Record<string, { score: number; tier: number; verified: boolean }>;
  giftDayIndex: number;
  lastGiftDate: string | null;
  ownedThemes: string[];
  processedTransactions: string[];
  tutorialDone: boolean;
}

export type LocalSave = Pick<ProgressState, Exclude<keyof CloudSave, 'v'> | 'sync'>;

export function toCloud(s: LocalSave): CloudSave {
  return {
    v: PROGRESS_VERSION,
    bestScore: s.bestScore,
    bestTier: s.bestTier,
    gamesPlayed: s.gamesPlayed,
    discoveredTiers: s.discoveredTiers.slice(0, 11),
    coins: s.coins,
    hammers: s.hammers,
    shakes: s.shakes,
    rerolls: s.rerolls,
    streak: s.streak,
    bestStreak: s.bestStreak,
    lastDailyDate: s.lastDailyDate,
    dailyHistory: lastDays(s.dailyHistory, 60),
    giftDayIndex: s.giftDayIndex,
    lastGiftDate: s.lastGiftDate,
    ownedThemes: s.ownedThemes.slice(0, 20),
    processedTransactions: s.processedTransactions.slice(-MAX_TRANSACTIONS),
    tutorialDone: s.tutorialDone,
  };
}

/** Keeps the most recent `n` dates (keys are YYYY-MM-DD, so they sort). */
function lastDays<T>(h: Record<string, T>, n: number): Record<string, T> {
  const keys = Object.keys(h).sort().slice(-n);
  const out: Record<string, T> = {};
  for (const k of keys) out[k] = h[k];
  return out;
}

function laterDate(a: string | null, b: string | null): string | null {
  if (a === null) return b;
  if (b === null) return a;
  return a >= b ? a : b;
}

function union(a: string[], b: string[], cap = Infinity): string[] {
  const out = [...a];
  for (const x of b) if (!out.includes(x)) out.push(x);
  return out.slice(-cap);
}

export type MergeResult =
  { kind: 'merged'; patch: Partial<ProgressState>; push: CloudSave } | { kind: 'newer-schema' };

export function mergeSaves(
  local: LocalSave,
  remote: CloudSave | null,
  uid: string,
  now: number,
): MergeResult {
  if (remote && remote.v > PROGRESS_VERSION) return { kind: 'newer-schema' };
  if (!remote) {
    const push = toCloud(local);
    return {
      kind: 'merged',
      push,
      patch: {
        sync: { accountUid: uid, lastSyncedBalances: pickBalances(local), lastSyncAt: now },
      },
    };
  }
  const baseline = local.sync.accountUid === uid ? local.sync.lastSyncedBalances : null;
  const balances = {} as Balances;
  for (const k of BALANCE_KEYS) {
    balances[k] = baseline
      ? Math.max(0, remote[k] + (local[k] - baseline[k]))
      : Math.max(remote[k], local[k]);
  }
  const history = { ...remote.dailyHistory };
  for (const [date, e] of Object.entries(local.dailyHistory)) {
    const r = history[date];
    if (!r) history[date] = e;
    else if (e.verified !== r.verified) history[date] = e.verified ? e : r;
    else history[date] = e.score >= r.score ? e : r;
  }
  const discovered = Array.from({ length: 11 }, (_, i) =>
    Boolean(local.discoveredTiers[i] || remote.discoveredTiers[i]),
  );
  const giftLocalNewer = (local.lastGiftDate ?? '') >= (remote.lastGiftDate ?? '');
  const merged: Omit<CloudSave, 'v'> = {
    bestScore: Math.max(local.bestScore, remote.bestScore),
    bestTier: Math.max(local.bestTier, remote.bestTier),
    gamesPlayed: Math.max(local.gamesPlayed, remote.gamesPlayed),
    discoveredTiers: discovered,
    ...balances,
    streak: Math.max(local.streak, remote.streak),
    bestStreak: Math.max(local.bestStreak, remote.bestStreak),
    lastDailyDate: laterDate(local.lastDailyDate, remote.lastDailyDate),
    dailyHistory: lastDays(history, 60),
    giftDayIndex: Math.max(local.giftDayIndex, remote.giftDayIndex),
    lastGiftDate: giftLocalNewer ? local.lastGiftDate : remote.lastGiftDate,
    ownedThemes: union(local.ownedThemes, remote.ownedThemes),
    processedTransactions: union(
      remote.processedTransactions,
      local.processedTransactions,
      MAX_TRANSACTIONS,
    ),
    tutorialDone: local.tutorialDone || remote.tutorialDone,
  };
  return {
    kind: 'merged',
    patch: { ...merged, sync: { accountUid: uid, lastSyncedBalances: balances, lastSyncAt: now } },
    push: { v: PROGRESS_VERSION, ...merged },
  };
}

export function pickBalances(s: Balances): Balances {
  return { coins: s.coins, hammers: s.hammers, shakes: s.shakes, rerolls: s.rerolls };
}
