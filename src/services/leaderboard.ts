// Verified daily leaderboard. A scored daily is submitted as a replay; the
// server re-simulates it with the same shared/sim code before writing
// leaderboards/{dateKey}/entries/{uid}. The client reads the top 50, its own
// entry and its rank, and caches the last board for offline viewing.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { USE_SERVER_FUNCTIONS } from '@/config/constants';
import type { GameInfo } from '@/game/useGameEngine';
import { useAuth } from '@/state/authStore';
import { useGameStore, type PendingDaily } from '@/state/gameStore';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { track } from './analytics';
import { onAuthChange } from './auth';
import { firebase } from './firebase';

export interface BoardEntry {
  uid: string;
  score: number;
  tier: number;
  displayName: string;
  region: string;
}

export interface Board {
  dateKey: string;
  entries: BoardEntry[];
  mine: { rank: number; score: number } | null;
  fetchedAt: number;
  offline: boolean;
}

export const BOARD_SIZE = 50;
export const REFRESH_THROTTLE_MS = 30_000;
const cacheKey = (dateKey: string) => `mergely.board.${dateKey}`;

/** Two-letter region code -> flag emoji (empty for unknown codes). */
export function flagEmoji(region: string): string {
  if (!/^[A-Z]{2}$/.test(region)) return '';
  return String.fromCodePoint(...[...region].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function buildPending(
  info: GameInfo,
  score: number,
  tier: number,
  localDate: string,
): PendingDaily {
  const drops: [number, number][] = [];
  for (let k = 0; k + 1 < info.replay.length; k += 2)
    drops.push([info.replay[k], info.replay[k + 1]]);
  return {
    replay: { v: 1, dateKey: info.dateKey, seed: info.seed, drops, endStep: info.step },
    score,
    tier,
    localDate,
  };
}

export type SubmitResult = 'verified' | 'rejected' | 'queued' | 'local';

/** Sends a pending scored daily. Keeps it queued if offline or signed out. */
export async function submitPending(): Promise<SubmitResult> {
  const pending = useGameStore.getState().pendingDaily;
  if (!pending) return 'local';
  if (!USE_SERVER_FUNCTIONS) {
    useGameStore.getState().setPendingDaily(null);
    return 'local';
  }
  const fb = firebase();
  if (!fb || !useAuth.getState().user) return 'queued';
  try {
    const region = getLocales()[0]?.regionCode ?? '';
    const res = await httpsCallable<unknown, { verified: boolean }>(
      fb.functions,
      'submitDailyScore',
    )({
      replay: pending.replay,
      claimedScore: pending.score,
      region,
    });
    useGameStore.getState().setPendingDaily(null);
    track('leaderboard_submit', { result: res.data.verified ? 'verified' : 'rejected' });
    if (res.data.verified) {
      useProgress.getState().finishDaily(pending.localDate, pending.score, pending.tier, true);
      return 'verified';
    }
    return 'rejected';
  } catch (e) {
    const code = String((e as { code?: string })?.code ?? '');
    // Invalid or out-of-date submissions will never pass: drop them.
    if (
      code.includes('invalid-argument') ||
      code.includes('failed-precondition') ||
      code.includes('resource-exhausted')
    ) {
      useGameStore.getState().setPendingDaily(null);
      return 'rejected';
    }
    logger.warn('leaderboard: submit failed, will retry', code);
    return 'queued';
  }
}

export function queueDailySubmission(
  info: GameInfo | null,
  score: number,
  tier: number,
  localDate: string,
): void {
  if (!info || !info.scored) return;
  useGameStore.getState().setPendingDaily(buildPending(info, score, tier, localDate));
  void submitPending();
}

export async function fetchBoard(dateKey: string): Promise<Board | null> {
  const fb = firebase();
  const cached = await readCached(dateKey);
  if (!fb) return cached;
  try {
    const col = collection(fb.db, 'leaderboards', dateKey, 'entries');
    const top = await getDocs(query(col, orderBy('score', 'desc'), limit(BOARD_SIZE)));
    const entries: BoardEntry[] = top.docs.map((d) => {
      const x = d.data();
      return {
        uid: d.id,
        score: x.score,
        tier: x.tier,
        displayName: x.displayName,
        region: x.region ?? '',
      };
    });
    let mine: Board['mine'] = null;
    const uid = useAuth.getState().user?.uid;
    if (uid) {
      const own = await getDoc(doc(col, uid));
      if (own.exists()) {
        const score = own.data().score as number;
        const above = await getCountFromServer(query(col, where('score', '>', score)));
        mine = { rank: above.data().count + 1, score };
      }
    }
    const board: Board = { dateKey, entries, mine, fetchedAt: Date.now(), offline: false };
    await AsyncStorage.setItem(cacheKey(dateKey), JSON.stringify(board));
    return board;
  } catch (e) {
    logger.warn('leaderboard: fetch failed', e);
    return cached;
  }
}

async function readCached(dateKey: string): Promise<Board | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(dateKey));
    return raw ? { ...(JSON.parse(raw) as Board), offline: true } : null;
  } catch {
    return null;
  }
}

let started = false;

/** Retries a queued submission whenever the player signs in. */
export function initLeaderboard(): void {
  if (started) return;
  started = true;
  onAuthChange((user) => {
    if (user) void submitPending();
  });
}
