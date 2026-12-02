// Server fulfilment for signed-in players: listens to users/{uid}/grants where
// applied == false, applies each grant once (deduplicated by transaction id)
// and marks it applied (the only change the rules allow).

import {
  collection,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import type { GrantInput } from '@/game/fulfillment';
import { useProgress } from '@/state/progressStore';
import { logger } from '@/utils/logger';

import { onAuthChange } from './auth';
import { firebase } from './firebase';

let unsubscribe: Unsubscribe | null = null;
let started = false;

export function initGrants(): void {
  if (started) return;
  started = true;
  onAuthChange((user) => {
    unsubscribe?.();
    unsubscribe = null;
    const fb = firebase();
    if (!user || !fb) return;
    const q = query(collection(fb.db, 'users', user.uid, 'grants'), where('applied', '==', false));
    unsubscribe = onSnapshot(
      q,
      (snap) => {
        for (const d of snap.docs) {
          const x = d.data();
          const grant: GrantInput = {
            productId: String(x.productId ?? ''),
            kind: x.kind === 'refund' ? 'refund' : 'purchase',
            coins: Number(x.coins ?? 0),
            hammers: Number(x.hammers ?? 0),
            shakes: Number(x.shakes ?? 0),
            rerolls: Number(x.rerolls ?? 0),
            theme: typeof x.theme === 'string' ? x.theme : undefined,
          };
          useProgress.getState().applyGrant(d.id, grant);
          updateDoc(d.ref, { applied: true }).catch((e) =>
            logger.warn('grants: mark applied failed', e),
          );
        }
      },
      (e) => logger.warn('grants: listener failed', e),
    );
  });
}
