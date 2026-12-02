// Server fulfilment for signed-in players: listens to users/{uid}/grants where
// applied == false and applies each grant exactly once:
//  1. claim it in a transaction (applied: true, appliedAt: server time,
//     claimedBy: this install's id; the only change the rules allow). If
//     another device claimed it first, this one skips it and gets the balances
//     through cloud save, so a grant never lands twice;
//  2. apply it (deduplicated by the document id, the store transaction id);
//  3. flush the progress store to storage at once.
// Recovery: if the app dies between 1 and 3, the grant is claimed but not on
// the device. Each time the listener starts, the grants this install claimed
// are re-read and those missing from processedTransactions are applied.

import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import type { GrantInput } from '@/game/fulfillment';
import { flushProgress, useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { onAuthChange } from './auth';
import { firebase, type FirebaseServices } from './firebase';

/** Most claimed grants re-checked on each start (newest first). */
export const MAX_RECOVERED_GRANTS = 50;

/** The grant a document describes (amounts as the Cloud Function wrote them). */
export function toGrantInput(x: Record<string, unknown>): GrantInput {
  return {
    productId: String(x.productId ?? ''),
    kind: x.kind === 'refund' ? 'refund' : 'purchase',
    coins: Number(x.coins ?? 0),
    hammers: Number(x.hammers ?? 0),
    shakes: Number(x.shakes ?? 0),
    rerolls: Number(x.rerolls ?? 0),
    theme: typeof x.theme === 'string' ? x.theme : undefined,
  };
}

/** Marks the grant applied unless it already is; true when this install claimed it. */
export function claimGrant(
  fb: FirebaseServices,
  uid: string,
  grantId: string,
  installId: string,
): Promise<boolean> {
  const ref = doc(fb.db, 'users', uid, 'grants', grantId);
  return runTransaction(fb.db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.get('applied') !== false) return false;
    tx.update(ref, { applied: true, appliedAt: serverTimestamp(), claimedBy: installId });
    return true;
  });
}

/**
 * Applies grants this install claimed but never applied (the app was killed
 * between the claim and the local apply). Resolves with the number recovered.
 */
export async function recoverClaimedGrants(
  fb: FirebaseServices,
  uid: string,
  installId: string,
): Promise<number> {
  const snap = await getDocs(
    query(
      collection(fb.db, 'users', uid, 'grants'),
      where('claimedBy', '==', installId),
      orderBy('appliedAt', 'desc'),
      limit(MAX_RECOVERED_GRANTS),
    ),
  );
  const processed = useProgress.getState().processedTransactions;
  // Oldest first, so a purchase is restored before its refund.
  const missing = snap.docs.filter((d) => !processed.includes(d.id)).reverse();
  for (const d of missing) {
    logger.debug('grants: recovering a grant claimed by this install', d.id);
    useProgress.getState().applyGrant(d.id, toGrantInput(d.data()));
  }
  if (missing.length > 0) await flushProgress();
  return missing.length;
}

/** Starts the listener for a signed-in player; returns the function that stops it. */
export function startGrantsListener(fb: FirebaseServices, uid: string): Unsubscribe {
  const installId = useProgress.getState().installId;
  const inFlight = new Set<string>();
  let stopped = false;

  const handle = async (id: string, grant: GrantInput): Promise<void> => {
    if (inFlight.has(id)) return;
    inFlight.add(id);
    try {
      if (stopped || !(await claimGrant(fb, uid, id, installId))) return;
      // Once claimed it is applied even if the player signed out meanwhile: it is theirs.
      useProgress.getState().applyGrant(id, grant);
      await flushProgress();
    } catch (e) {
      logger.warn('grants: could not apply a grant', id, e);
    } finally {
      inFlight.delete(id);
    }
  };

  recoverClaimedGrants(fb, uid, installId).catch((e) =>
    logger.warn('grants: could not check claimed grants', e),
  );

  const unsubscribe = onSnapshot(
    query(collection(fb.db, 'users', uid, 'grants'), where('applied', '==', false)),
    (snap) => {
      for (const d of snap.docs) void handle(d.id, toGrantInput(d.data()));
    },
    (e) => logger.warn('grants: listener failed', e),
  );
  return () => {
    stopped = true;
    unsubscribe();
  };
}

let stop: Unsubscribe | null = null;
let started = false;

export function initGrants(): void {
  if (started) return;
  started = true;
  onAuthChange((user) => {
    stop?.();
    stop = null;
    const fb = firebase();
    if (!user || !fb) return;
    stop = startGrantsListener(fb, user.uid);
  });
}
