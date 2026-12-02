// Cloud save in users/{uid}: synced on sign-in, then at most every 30 s while
// progress changes, and right away when the app goes to the background.
// Failures never block play; the local store stays the source of truth
// offline.
//
// Every sync is one Firestore transaction: read the server copy, merge it with
// the device copy (mergeSaves), write the merged copy, then store it on the
// device with the new baseline. A plain write after an earlier read could
// overwrite what another device saved in between; inside the transaction
// Firestore retries the merge on a conflicting write instead. Changes the
// player makes while the transaction runs are merged on top afterwards.
//
// Nothing is pushed until the first sync after sign-in succeeded (a push
// without the server copy would overwrite it): a failed sync is retried after
// 60 s and on the next foreground.

import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { AppState } from 'react-native';

import { mergeSaves, pickBalances, toCloud, type CloudSave } from '@/game/cloudMerge';
import { useAuth } from '@/state/authStore';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { onAuthChange, onBeforeSignOut } from './auth';
import { firebase } from './firebase';

const PUSH_DEBOUNCE_MS = 30_000;
export const SYNC_RETRY_MS = 60_000;
/** Longest wait for the final push when signing out. */
export const FINAL_PUSH_TIMEOUT_MS = 6_000;

export type SyncResult = 'synced' | 'skipped' | 'failed' | 'blocked';

let timer: ReturnType<typeof setTimeout> | null = null;
/** Set when the server holds a save from a newer app version: never overwrite it. */
let blocked = false;
/** The first sync for this account succeeded, so pushes may follow. */
let ready = false;
/** What the server holds after the last sync, so unchanged progress is not pushed. */
let lastPushed = '';
/** The sync in flight; a new account never waits on the previous one's. */
let running: { uid: string; promise: Promise<SyncResult> } | null = null;

function clearTimer(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
}

async function runSync(uid: string): Promise<SyncResult> {
  const fb = firebase();
  const user = useAuth.getState().user;
  if (!fb || !user || user.uid !== uid || blocked) return 'skipped';
  const before = useProgress.getState();
  const beforeJson = JSON.stringify(toCloud(before));
  const ref = doc(fb.db, 'users', uid);
  let res: ReturnType<typeof mergeSaves>;
  try {
    res = await runTransaction(fb.db, async (tx) => {
      const snap = await tx.get(ref);
      const remote = snap.exists() ? (snap.data() as CloudSave) : null;
      const merged = mergeSaves(before, remote, uid, Date.now());
      if (merged.kind === 'merged') {
        tx.set(ref, {
          ...merged.push,
          // Only the account's own verified email, so documents are identifiable in the console.
          ...(user.email && user.emailVerified ? { email: user.email } : {}),
          updatedAt: serverTimestamp(),
        });
      }
      return merged;
    });
  } catch (e) {
    logger.warn('cloud save: sync failed', e);
    return 'failed';
  }
  if (res.kind === 'newer-schema') {
    blocked = true;
    logger.warn('cloud save: the server save is from a newer app version; not overwriting it');
    return 'blocked';
  }
  if (useAuth.getState().user?.uid !== uid) return 'skipped';
  const pushed = res.push;
  // Set first: the store updates below must not schedule a push of what the
  // server already holds.
  lastPushed = JSON.stringify(pushed);
  ready = true;
  const now = useProgress.getState();
  if (JSON.stringify(toCloud(now)) === beforeJson) {
    useProgress.setState(res.patch);
  } else {
    // The player changed something while the transaction ran: keep that change
    // on top of the merged copy (its delta since `before`), then push again.
    const onTop = mergeSaves(
      {
        ...now,
        sync: { accountUid: uid, lastSyncedBalances: pickBalances(before), lastSyncAt: 0 },
      },
      pushed,
      uid,
      Date.now(),
    );
    if (onTop.kind === 'merged') useProgress.setState(onTop.patch);
  }
  // The baseline is what the server now holds.
  useProgress.setState({
    sync: { accountUid: uid, lastSyncedBalances: pickBalances(pushed), lastSyncAt: Date.now() },
  });
  return 'synced';
}

/** Pulls, merges and pushes now. Concurrent calls share one run. */
export function syncNow(): Promise<SyncResult> {
  const user = useAuth.getState().user;
  if (!user) return Promise.resolve('skipped');
  clearTimer();
  if (running?.uid === user.uid) return running.promise;
  const entry = {
    uid: user.uid,
    promise: runSync(user.uid)
      .then((result) => {
        if (result === 'failed') retryLater();
        else schedule();
        return result;
      })
      .finally(() => {
        if (running === entry) running = null;
      }),
  };
  running = entry;
  return entry.promise;
}

function retryLater(): void {
  if (!useAuth.getState().user || blocked || timer !== null) return;
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, SYNC_RETRY_MS);
}

function hasChanges(): boolean {
  return JSON.stringify(toCloud(useProgress.getState())) !== lastPushed;
}

function schedule(): void {
  if (!useAuth.getState().user || blocked || !ready || !hasChanges()) return;
  if (timer === null)
    timer = setTimeout(() => {
      timer = null;
      void syncNow();
    }, PUSH_DEBOUNCE_MS);
}

export function flushCloudSave(): void {
  if (!ready || blocked || !hasChanges()) return;
  void syncNow();
}

/**
 * Before sign-out: push pending changes while the account is still signed in,
 * giving up after FINAL_PUSH_TIMEOUT_MS (the changes then stay on the device).
 */
export async function finalPush(): Promise<void> {
  if (!ready || blocked || (!hasChanges() && !running)) return;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    syncNow(),
    new Promise<void>((resolve) => {
      timeout = setTimeout(resolve, FINAL_PUSH_TIMEOUT_MS);
    }),
  ]);
  if (timeout !== undefined) clearTimeout(timeout);
}

function reset(): void {
  clearTimer();
  running = null;
  ready = false;
  blocked = false;
  lastPushed = '';
}

let started = false;

export function initCloudSave(): void {
  if (started) return;
  started = true;
  onAuthChange((user) => {
    reset();
    if (user) void syncNow();
  });
  onBeforeSignOut(finalPush);
  useProgress.subscribe((s, prev) => {
    if (s !== prev) schedule();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'background') flushCloudSave();
    // A sync that failed (or never ran) is retried when the player comes back.
    else if (state === 'active' && !ready && !blocked && useAuth.getState().user) void syncNow();
  });
}
